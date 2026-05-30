import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as path from "path";

export class OrderStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const orderTable = new dynamodb.Table(this, "OrdersTable", {
      tableName: "orders-dev", // changed from "Orders"
      partitionKey: {
        name: "id",
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const placeOrderFn = new nodejs.NodejsFunction(this, "PlaceOrderFn", {
      runtime: lambda.Runtime.NODEJS_22_X,
      entry: path.join(__dirname, "lambda/order/place-order.ts"),
      handler: "handler",
      environment: {
        ORDERS_TABLE_NAME: orderTable.tableName,
        PRODUCTS_TABLE_NAME: "Products",
      },
    });
    

    const productTable = dynamodb.Table.fromTableName(
      this,
      'ImportedProductTable',
      'Products',
    );
    orderTable.grantReadWriteData(placeOrderFn);
    productTable.grantReadWriteData(placeOrderFn);



    const api = new apigateway.RestApi(this, "OrdersRestApi", {
      restApiName: "orders-api",
      deployOptions: {
        stageName: "prod",
      },
    });

    const ordersResource = api.root.addResource("place-order");

    ordersResource.addMethod(
      "POST",
      new apigateway.LambdaIntegration(placeOrderFn)
    );

    new cdk.CfnOutput(this, "OrdersTableName", {
      value: orderTable.tableName,
    });

    new cdk.CfnOutput(this, "ApiBaseUrl", {
      value: api.url,
    });

    new cdk.CfnOutput(this, "PlaceOrderUrl", {
      value: `${api.url}place-order`,
    });
  }
}