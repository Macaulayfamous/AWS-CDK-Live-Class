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


    const createPayPalPyamentFn = new nodejs.NodejsFunction(
      this,
      "CreatePayPalPaymentFn",
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(
          __dirname,
          "lambda/payment/create-paypal-payment.ts"
        ),
        handler: "handler",
        timeout: cdk.Duration.seconds(15),
        memorySize: 256,
        environment: {
        PAYPAL_CLIENT_ID: "AR784BPCyKl0lckMgfOzBe1Hw_g0WJ6FAyoh5AI5l2XTv8lJ43lZ1PMDgfjnSUxlgD2R8M1k5Zd7aNEK",
        PAYPAL_CLIENT_SECRET: "ENiuI9ClN6RNA5y5lZHV9ifWAAsmESPt8eil13vypy6Hkie9I5ZYUl2_a_gOPI4e2Gr21WoxC7U7XBoe",
},
      }
    );
    

    const capturePaymentFn = new nodejs.NodejsFunction(
      this,
      "capturePaymentFn",
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(
          __dirname,
          "lambda/payment/capture-paypal-payment.ts"
        ),
        handler: "handler",
        timeout: cdk.Duration.seconds(15),
        memorySize: 256,
        environment: {
        ORDERS_TABLE_NAME:"orders-dev",
        PAYPAL_CLIENT_ID: "AR784BPCyKl0lckMgfOzBe1Hw_g0WJ6FAyoh5AI5l2XTv8lJ43lZ1PMDgfjnSUxlgD2R8M1k5Zd7aNEK",
        PAYPAL_CLIENT_SECRET: "ENiuI9ClN6RNA5y5lZHV9ifWAAsmESPt8eil13vypy6Hkie9I5ZYUl2_a_gOPI4e2Gr21WoxC7U7XBoe",
},
      }
    );
    

    const productTable = dynamodb.Table.fromTableName(
      this,
      'ImportedProductTable',
      'Products',
    );
    orderTable.grantReadWriteData(placeOrderFn);
    productTable.grantReadWriteData(placeOrderFn);
    orderTable.grantReadWriteData(capturePaymentFn);



    const api = new apigateway.RestApi(this, "OrdersRestApi", {
      restApiName: "orders-api",
      deployOptions: {
        stageName: "prod",
      },
    });

    const ordersResource = api.root.addResource("place-order");
    const captureResource = api.root.addResource('capture-payment');

    ordersResource.addMethod(
      "POST",
      new apigateway.LambdaIntegration(placeOrderFn)
    );

    const createPaypalPaymentResource = api.root.addResource(
      'create-paypal-payment'
    );

    createPaypalPaymentResource.addMethod(
      'POST',
      new apigateway.LambdaIntegration(createPayPalPyamentFn)
    );

    captureResource.addMethod(
      'POST',
      new apigateway.LambdaIntegration(capturePaymentFn)
    )

    new cdk.CfnOutput(this, "OrdersTableName", {
      value: orderTable.tableName,
    });

    new cdk.CfnOutput(this, "ApiBaseUrl", {
      value: api.url,
    });

    new cdk.CfnOutput(this, "PlaceOrderUrl", {
      value: `${api.url}place-order`,
    });

    new cdk.CfnOutput(this, 'CreatePayPalPaymentUrl',{
      value: `${api.url}create-paypal-payment`
    });
        new cdk.CfnOutput(this, 'CapturePaymentUrl',{
      value: `${api.url}capture-payment`
    })

  }
}