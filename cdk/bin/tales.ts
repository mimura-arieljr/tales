import { App } from 'aws-cdk-lib';
import { TalesStack } from '../lib/tales-stack';

const app = new App();
new TalesStack(app, 'TalesStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-2' },
  description: 'Tales story pointing - static site, WebSocket API, rooms table',
});
