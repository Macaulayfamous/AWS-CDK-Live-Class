import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";//AWS CDK Building Blocks
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as path from 'path';



export class CategoryStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props?: cdk.StackProps){
        super(scope, id, props);

        const uploadBucket = new s3.Bucket(this, "UploadBucket", {
           removalPolicy: cdk.RemovalPolicy.DESTROY,
           autoDeleteObjects: true,
           bucketName:'categories-images-bucket-wanpadi-mac',
        });
        const categoriesTable = new dynamodb.Table(this, "categoriesTable",{
        tableName: 'Categories2',
         partitionKey: {
            name: "fileName",
            type: dynamodb.AttributeType.STRING,
         },
         billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
         removalPolicy: cdk.RemovalPolicy.DESTROY
         
        });
     
    const getUploadUrlLambda =  new nodejs.NodejsFunction(this,"GetUploadUrlLambda",{
                runtime: lambda.Runtime.NODEJS_24_X,
                entry: path.join(__dirname, 'lambda/categories/get-upload-url.ts'),
                handler: "handler",
                environment:{
                    BUCKET_NAME: uploadBucket.bucketName,
                },
            });
    
    uploadBucket.grantPut(getUploadUrlLambda);
      const api = new apigateway.RestApi(this, "UploadAPi",{
                restApiName: "Category Service",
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