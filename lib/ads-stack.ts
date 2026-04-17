import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";//AWS CDK Building Blocks
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as path from 'path';
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as s3n from "aws-cdk-lib/aws-s3-notifications";


export class AdsStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props?: cdk.StackProps){
        super(scope, id, props);

        const uploadBucket = new s3.Bucket(this, "UploadBucket", {
           removalPolicy: cdk.RemovalPolicy.DESTROY,
           autoDeleteObjects: true,
           bucketName:'ads-images-bucket-wanmac-mac',
        });
        const adsTable = new dynamodb.Table(this, "AdsTable",{
         partitionKey: {
            name: "fileName",
            type: dynamodb.AttributeType.STRING,
         },
         billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
         removalPolicy: cdk.RemovalPolicy.DESTROY
         
        });
        const getUploadUrlLambda =  new nodejs.NodejsFunction(this,"GetUploadUrlLambda",{
            runtime: lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, 'lambda/ads/get-upload-url.ts'),
            handler: "handler",
            environment:{
                BUCKET_NAME: uploadBucket.bucketName,
            },
        });


         const confirmUploadFunction =  new nodejs.NodejsFunction(this,"ConfirmUploadLambda",{
            runtime: lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, 'lambda/ads/confirm-upload.ts'),
            handler: "handler",
            environment:{
                BUCKET_NAME: uploadBucket.bucketName,
                DYNAMODB_TABLE: adsTable.tableName,
                REGION_NAME: this.region
            },
        });

          const getAdsFunction =  new nodejs.NodejsFunction(this,"GetAdsFunction",{
            runtime: lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, 'lambda/ads/get-ads.ts'),
            handler: "handler",
            environment:{
                
                DYNAMODB_TABLE: adsTable.tableName,
            },
        });

        uploadBucket.grantPut(getUploadUrlLambda);
        adsTable.grantWriteData(confirmUploadFunction);
        adsTable.grantReadWriteData(getAdsFunction);

        uploadBucket.addEventNotification(
           s3.EventType.OBJECT_CREATED_PUT,
           new s3n.LambdaDestination(confirmUploadFunction)
        );

        const api = new apigateway.RestApi(this, "UploadAPi",{
            restApiName: "Ads Service",
            deployOptions: {
                stageName: "dev",
            },
        });
       const uploadUrl = api.root.addResource('upload-url');
       const getAdsUrl = api.root.addResource('get-ads');

       uploadUrl.addMethod("POST", new apigateway.LambdaIntegration(getUploadUrlLambda));
       getAdsUrl.addMethod('GET', new apigateway.LambdaIntegration(getAdsFunction));

        new cdk.CfnOutput(this, "BucketName", {
            value: uploadBucket.bucketName
        });

        new cdk.CfnOutput(this, "UploadUrlEndpoint", {
            value: `${api.url}upload-url`,
        });

        new cdk.CfnOutput(this, "GetAdsUrl", {
            value: `${api.url}get-ads`,
        });
    }
}