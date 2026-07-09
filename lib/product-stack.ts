import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import path from "path";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as s3n from "aws-cdk-lib/aws-s3-notifications";

// UPDATED: import Cognito so API Gateway can read JWT token claims
import * as cognito from "aws-cdk-lib/aws-cognito";

export class ProductStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const UploadProductBucket = new s3.Bucket(this, "UploadProductBucket", {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      bucketName: "products-images-bucket-wanmac-mac-00",
    });

    const productTable = new dynamodb.Table(this, "ProductTable", {
      tableName: "Products",
      partitionKey: {
        name: "id",
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    

    const getUploadUrlFn = new nodejs.NodejsFunction(this, "GetUploadUrlFn", {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(__dirname, "lambda/product/get-upload-url.ts"),
      handler: "handler",
      environment: {
        DYNAMODB_TABLE: productTable.tableName,
        BUCKET_NAME: UploadProductBucket.bucketName,
      },
    });

    const getProductFn = new nodejs.NodejsFunction(this, "GetProductFn", {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(__dirname, "lambda/product/get-products.ts"),
      handler: "handler",
      environment: {
        DYNAMODB_TABLE: productTable.tableName,
      },
    });

    const updateProductImageFn = new nodejs.NodejsFunction(
      this,
      "UpdateProductImageFn",
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(__dirname, "lambda/product/update-product-image.ts"),
        handler: "handler",
        environment: {
          DYNAMODB_TABLE: productTable.tableName,
        },
      }
    );

    UploadProductBucket.grantPut(getUploadUrlFn);
    productTable.grantWriteData(getUploadUrlFn);
    productTable.grantReadWriteData(updateProductImageFn);
    productTable.grantReadData(getProductFn);

    UploadProductBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(updateProductImageFn)
    );

    const api = new apigateway.RestApi(this, "UploadAPi", {
      restApiName: "Product Service",
      deployOptions: {
        stageName: "dev",
      },
    });

    // UPDATED: import your existing Cognito User Pool
    const userPool = cognito.UserPool.fromUserPoolId(
      this,
      "ImportedUserPool",
      "eu-north-1_59gBpzT1O" // change this if your user pool id is different
    );

    // UPDATED: create Cognito authorizer for protected routes
    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
      this,
      "ProductApiAuthorizer",
      {
        cognitoUserPools: [userPool],
      }
    );

    const uploadUrl = api.root.addResource("upload-url");
    const getProducts = api.root.addResource("products");

    // UPDATED: protect POST /upload-url with Cognito
    uploadUrl.addMethod(
      "POST",
      new apigateway.LambdaIntegration(getUploadUrlFn),
      {
        authorizer,
        authorizationType: apigateway.AuthorizationType.COGNITO,
      }
    );

    getProducts.addMethod("GET", new apigateway.LambdaIntegration(getProductFn));

    new cdk.CfnOutput(this, "UploadUrlEndpoint", {
      value: `${api.url}upload-url`,
    });

    new cdk.CfnOutput(this, "GETPRODUCTS", {
      value: `${api.url}products`,
    });
  }
}