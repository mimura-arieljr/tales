import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, Tags, type StackProps } from 'aws-cdk-lib';
import { WebSocketApi, WebSocketStage } from 'aws-cdk-lib/aws-apigatewayv2';
import { WebSocketLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { CfnBudget } from 'aws-cdk-lib/aws-budgets';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3';
import { BucketDeployment, Source } from 'aws-cdk-lib/aws-s3-deployment';
import type { Construct } from 'constructs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CLIENT_ROUTES = ['joinRoom', 'leaveRoom', 'setName', 'submitSelection', 'reveal', 'reset', 'setTicket', 'accept', 'setScale', 'ping'];

/**
 * Tales: static client on S3 + CloudFront, rooms on API Gateway WebSockets + Lambda + DynamoDB.
 * - Pass the budget alert email with `-c alertEmail=...`; it is never committed.
 */
export class TalesStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const alertEmail = this.node.tryGetContext('alertEmail') as string | undefined;
    if (!alertEmail) throw new Error('Missing context alertEmail. Deploy with -c alertEmail=you@example.com');
    // Overridable so tests and destroy work without a client build.
    const clientDist = (this.node.tryGetContext('clientDist') as string | undefined) ?? path.join(ROOT, 'client/dist');

    Tags.of(this).add('app', 'tales');

    // Rooms are short-lived, so the table holds nothing worth retaining.
    const table = new Table(this, 'Rooms', {
      partitionKey: { name: 'PK', type: AttributeType.STRING },
      sortKey: { name: 'SK', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'expiresAt',
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const bucket = new Bucket(this, 'Site', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const origin = S3BucketOrigin.withOriginAccessControl(bucket);
    const distribution = new cloudfront.Distribution(this, 'Cdn', {
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      additionalBehaviors: {
        // Always fetch the latest WebSocket URL.
        '/config.json': {
          origin,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        },
      },
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 200,
        responsePagePath: '/index.html',
        ttl: Duration.seconds(0),
      })),
    });

    const handler = new NodejsFunction(this, 'RoomHandler', {
      entry: path.join(ROOT, 'server/src/lambda.ts'),
      projectRoot: ROOT,
      depsLockFilePath: path.join(ROOT, 'server/package-lock.json'),
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
      logGroup: new LogGroup(this, 'RoomHandlerLogs', {
        retention: RetentionDays.ONE_WEEK,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        TABLE_NAME: table.tableName,
        ALLOWED_ORIGINS: `https://${distribution.distributionDomainName}`,
      },
      bundling: { minify: true, sourceMap: true },
    });
    table.grantReadWriteData(handler);

    const integration = new WebSocketLambdaIntegration('RoomIntegration', handler);
    const api = new WebSocketApi(this, 'Api', {
      connectRouteOptions: { integration },
      disconnectRouteOptions: { integration },
      defaultRouteOptions: { integration },
    });
    for (const route of CLIENT_ROUTES) api.addRoute(route, { integration });
    api.grantManageConnections(handler);

    const stage = new WebSocketStage(this, 'Prod', {
      webSocketApi: api,
      stageName: 'prod',
      autoDeploy: true,
      throttle: { rateLimit: 5, burstLimit: 20 },
    });

    new BucketDeployment(this, 'DeploySite', {
      destinationBucket: bucket,
      sources: [
        Source.asset(clientDist),
        Source.jsonData('config.json', { wsUrl: stage.url }),
      ],
      distribution,
      distributionPaths: ['/*'],
      // Keep old hashed assets so tabs opened before a redeploy still load.
      prune: false,
    });

    new CfnBudget(this, 'Budget', {
      budget: {
        budgetName: 'tales-monthly',
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: 1, unit: 'USD' },
        costFilters: { TagKeyValue: ['user:app$tales'] },
      },
      notificationsWithSubscribers: [
        { type: 'ACTUAL', threshold: 80 },
        { type: 'FORECASTED', threshold: 100 },
      ].map(({ type, threshold }) => ({
        notification: {
          notificationType: type,
          comparisonOperator: 'GREATER_THAN',
          threshold,
          thresholdType: 'PERCENTAGE',
        },
        subscribers: [{ subscriptionType: 'EMAIL', address: alertEmail }],
      })),
    });

    new CfnOutput(this, 'SiteUrl', { value: `https://${distribution.distributionDomainName}` });
    new CfnOutput(this, 'WebSocketUrl', { value: stage.url });
  }
}
