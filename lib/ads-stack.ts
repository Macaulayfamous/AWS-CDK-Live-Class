import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";//AWS CDK Building Blocks
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as path from 'path';
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';


export class AdsStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props?: cdk.StackProps){
        super(scope, id, props);

        const uploadBucket = new s3.Bucket(this, "UploadBucket", {
           removalPolicy: cdk.RemovalPolicy.DESTROY,
           autoDeleteObjects: true,
           bucketName:'ads-images-bucket-wanmac-mac',
        });
        const getUploadUrlLambda =  new nodejs.NodejsFunction(this,"GetUploadUrlLambda",{
            runtime: lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, 'lambda/ads/get-upload-url.ts'),
            handler: "handler",
            environment:{
                BUCKET_NAME: uploadBucket.bucketName,
            },
        });

        uploadBucket.grantPut(getUploadUrlLambda);

        const api = new apigateway.RestApi(this, "UploadAPi",{
            restApiName: "Upload Service",
            deployOptions: {
                stageName: "dev",
            },
        });
       const uploadUrl = api.root.addResource('upload-url');

       uploadUrl.addMethod("POST", new apigateway.LambdaIntegration(getUploadUrlLambda));
        new cdk.CfnOutput(this, "BucketName", {
            value: uploadBucket.bucketName
        });

        new cdk.CfnOutput(this, "UploadUrlEndpoint", {
            value: `${api.url}upload-url`,
        });
    }
}