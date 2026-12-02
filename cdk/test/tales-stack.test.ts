import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { TalesStack } from '../lib/tales-stack';

// A stub client build, so tests pass on a fresh clone without building the client.
const stubDist = mkdtempSync(path.join(tmpdir(), 'tales-dist-'));
mkdirSync(stubDist, { recursive: true });
writeFileSync(path.join(stubDist, 'index.html'), '<!doctype html>');

function synth(context: Record<string, unknown> = { alertEmail: 'test@example.com', clientDist: stubDist }) {
  // Skip Lambda bundling in unit tests.
  const app = new App({ context: { ...context, 'aws:cdk:bundling-stacks': [] } });
  const stack = new TalesStack(app, 'TalesStack', { env: { region: 'ap-southeast-2' } });
  return Template.fromStack(stack);
}

const t = synth();

describe('TalesStack', () => {
  it('bucket blocks public access and is only reachable through OAC', () => {
    t.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true,
      },
    });
    t.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
    t.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: 'index.html',
        DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: 'redirect-to-https' }),
        CustomErrorResponses: Match.arrayWith([
          Match.objectLike({ ErrorCode: 403, ResponseCode: 200, ResponsePagePath: '/index.html' }),
          Match.objectLike({ ErrorCode: 404, ResponseCode: 200, ResponsePagePath: '/index.html' }),
        ]),
      }),
    });
  });

  it('table has PK/SK and TTL on expiresAt, on-demand billing', () => {
    t.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [
        { AttributeName: 'PK', KeyType: 'HASH' },
        { AttributeName: 'SK', KeyType: 'RANGE' },
      ],
      BillingMode: 'PAY_PER_REQUEST',
      TimeToLiveSpecification: { AttributeName: 'expiresAt', Enabled: true },
    });
  });

  it('websocket stage prod throttles at rate 5 burst 20', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      StageName: 'prod',
      AutoDeploy: true,
      DefaultRouteSettings: Match.objectLike({ ThrottlingRateLimit: 5, ThrottlingBurstLimit: 20 }),
    });
  });

  it('routes every client action to the handler', () => {
    for (const key of ['$connect', '$disconnect', '$default', 'joinRoom', 'setName', 'submitSelection', 'reveal', 'reset', 'setTicket', 'accept', 'setScale', 'ping']) {
      t.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: key });
    }
    t.hasResourceProperties('AWS::ApiGatewayV2::Api', {
      ProtocolType: 'WEBSOCKET',
      RouteSelectionExpression: '$request.body.action',
    });
  });

  it('lambda has TABLE_NAME and ALLOWED_ORIGINS, arm64, and log retention 7 days', () => {
    t.hasResourceProperties('AWS::Lambda::Function', {
      Architectures: ['arm64'],
      Environment: { Variables: { TABLE_NAME: Match.anyValue(), ALLOWED_ORIGINS: Match.anyValue() } },
    });
    t.hasResourceProperties('AWS::Logs::LogGroup', { RetentionInDays: 7 });
  });

  it('config.json is deployed with the WebSocket URL', () => {
    t.hasResourceProperties('Custom::CDKBucketDeployment', {
      SourceMarkers: Match.arrayWith([Match.objectLike({ '<<marker:0xbaba:0>>': Match.anyValue() })]),
      DistributionPaths: ['/*'],
    });
  });

  it('budget is $1 USD monthly, filtered by tag app=tales, notifying at 80 actual and 100 forecast', () => {
    t.hasResourceProperties('AWS::Budgets::Budget', {
      Budget: Match.objectLike({
        BudgetType: 'COST',
        TimeUnit: 'MONTHLY',
        BudgetLimit: { Amount: 1, Unit: 'USD' },
        CostFilters: { TagKeyValue: ['user:app$tales'] },
      }),
      NotificationsWithSubscribers: Match.arrayWith([
        Match.objectLike({
          Notification: Match.objectLike({ NotificationType: 'ACTUAL', Threshold: 80 }),
          Subscribers: [{ SubscriptionType: 'EMAIL', Address: 'test@example.com' }],
        }),
        Match.objectLike({ Notification: Match.objectLike({ NotificationType: 'FORECASTED', Threshold: 100 }) }),
      ]),
    });
  });

  it('every taggable resource carries app=tales', () => {
    for (const type of ['AWS::S3::Bucket', 'AWS::DynamoDB::Table', 'AWS::Lambda::Function', 'AWS::CloudFront::Distribution', 'AWS::ApiGatewayV2::Api']) {
      const resources = t.findResources(type);
      // CDK's own custom-resource providers are raw CloudFormation and are not taggable via Tags.of.
      for (const [id, r] of Object.entries(resources)) {
        if (id.startsWith('Custom')) continue;
        const tags = r.Properties.Tags;
        const flat = Array.isArray(tags) ? tags : Object.entries(tags ?? {}).map(([Key, Value]) => ({ Key, Value }));
        expect(flat, type).toEqual(expect.arrayContaining([{ Key: 'app', Value: 'tales' }]));
      }
    }
  });

  it('synth throws without alertEmail', () => {
    expect(() => synth({ clientDist: stubDist })).toThrow(/alertEmail/);
  });

  it('reads the client build path from context', () => {
    expect(() => synth({ alertEmail: 'test@example.com', clientDist: '/nonexistent/tales-dist' })).toThrow(/Cannot find asset/);
  });

  it('keeps old hashed assets on redeploy so open tabs do not break', () => {
    t.hasResourceProperties('Custom::CDKBucketDeployment', { Prune: false });
  });
});
