import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import path from "path";
import { handler } from "./lambda/ads/confirm-upload";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as s3n from "aws-cdk-lib/aws-s3-notifications";



export class ProductStack extends cdk.Stack{
    constructor(scope: Construct, id: string, props?: cdk.StackProps){
        super(scope, id, props);

        const UploadProductBucket = new s3.Bucket(this, "UploadProductBucket",{
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,
            bucketName: 'products-images-bucket-wanmac-mac-00',
        });

        const productTable = new dynamodb.Table(this, "ProductTable",{
            tableName: "Products",
            partitionKey: {
                name: "id",
                type: dynamodb.AttributeType.STRING,
            },
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
            removalPolicy: cdk.RemovalPolicy.DESTROY
        });
        

        //Lambda: get Upload Url
        const getUploadUrlFn = new nodejs.NodejsFunction(this, "GetUploadUrlFn",{
            runtime : lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, "lambda/product/get-upload-url.ts"),
            handler: "handler",
            environment:{
                DYNAMODB_TABLE: productTable.tableName,
                BUCKET_NAME: UploadProductBucket.bucketName,
            },
        });

        const getProductFn = new nodejs.NodejsFunction(this, "GetProductFn",{
            runtime : lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, "lambda/product/get-products.ts"),
            handler: "handler",
            environment:{
                DYNAMODB_TABLE: productTable.tableName,
            },
        });


          const updateProductImageFn = new nodejs.NodejsFunction(this, "UpdateProductImageFn",{
            runtime : lambda.Runtime.NODEJS_24_X,
            entry: path.join(__dirname, "lambda/product/update-product-image.ts"),
            handler: "handler",
            environment:{
                DYNAMODB_TABLE: productTable.tableName,
            },
        });

        ///Permissions
        UploadProductBucket.grantPut(getUploadUrlFn);
        productTable.grantWriteData(getUploadUrlFn);
        productTable.grantReadWriteData(updateProductImageFn);
        productTable.grantReadData(getProductFn);

        //Trigger Lambda when  file is upload to s3
        UploadProductBucket.addEventNotification(
            s3.EventType.OBJECT_CREATED,
            new s3n.LambdaDestination(updateProductImageFn)
        );
        //the Api gateway route that connects the function to the outside world
         const api = new apigateway.RestApi(this, "UploadAPi",{
                     restApiName: "Product Service",
                     deployOptions: {
                         stageName: "dev",
                     },
                 });
        const uploadUrl = api.root.addResource('upload-url');
        const getProducts = api.root.addResource('products')
         
    uploadUrl.addMethod("POST", new apigateway.LambdaIntegration(getUploadUrlFn));
    getProducts.addMethod('GET', new apigateway.LambdaIntegration(getProductFn));

     new cdk.CfnOutput(this, "UploadUrlEndpoint", {
                value: `${api.url}upload-url`,
            });
    
           new cdk.CfnOutput(this, "GETPRODUCTS", {
                value: `${api.url}products`,
            });
    }
}