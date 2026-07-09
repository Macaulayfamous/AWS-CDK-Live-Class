
import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
    DynamoDBDocumentClient,
    UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(client);
interface CapturePayPalPaymentBody {
    orderId: string;
    paypalOrderId: string;
}

interface PayPalAccessTokenResponse {
    access_token: string;
}

interface PayPalCaptureResponse {
    id: string;
    status: string
}

async function getPayPalAccessToken(): Promise<string>{
    const auth = Buffer.from(
        `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
    ).toString("base64");

    const response = await fetch(
        'https://api-m.sandbox.paypal.com/v1/oauth2/token',{
           method: "POST",
           headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
           } ,

           body: "grant_type=client_credentials",
        }
    );

    const data  = (await response.json()) as PayPalAccessTokenResponse;
    if(!response.ok){
        throw new Error('Failed to get PayPal access token');
    }

    return data.access_token;
}


async function capturePayPalOrder(
  paypalOrderId: string
): Promise<PayPalCaptureResponse> {
  const accessToken = await getPayPalAccessToken();

  const response = await fetch(
    `https://api-m.sandbox.paypal.com/v2/checkout/orders/${paypalOrderId}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    }
  );

  const text = await response.text();

  if (!response.ok) {
    console.error("PayPal capture failed:", text);
    throw new Error("Failed to capture paypal payment");
  }

  if (!text) {
    throw new Error("PayPal returned empty response body");
  }

  return JSON.parse(text) as PayPalCaptureResponse;
}

export const handler : APIGatewayProxyHandlerV2 = async (event) =>{
     try {
        if(!event.body){
            return {
                statusCode: 400,
                body: JSON.stringify({
                    message: "missing request body",
                }),
            };
        }

        const body = JSON.parse(event.body) as CapturePayPalPaymentBody;

        if(!body.paypalOrderId){
            return {
                statusCode: 400,
                body: JSON.stringify({
                    message: "Paypal order id is required"
                })
            }
        }

        const capture = await capturePayPalOrder(body.paypalOrderId);
        if(capture.status === "COMPLETED"){
           await ddbDocClient.send(
            new UpdateCommand({
                TableName: process.env.ORDERS_TABLE_NAME,
                Key: {
                    id: body.orderId,
                },
                UpdateExpression:
                "SET #status = :status, paidAt = :paidAt,  paypalOrderId = :paypalOrderId",
                ExpressionAttributeNames: {
                    "#status": "status",
                },
                ExpressionAttributeValues:{
                    ":status": "PAID",
                    ":paidAt": new Date().toISOString(),
                    ":paypalOrderId": body.paypalOrderId,
                },
            })
           )  ;
        }

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 
                capture.status === "COMPLETED"? "Payment Captured successfully": "Payment was not completed",
                paypalOrderId: body.paypalOrderId,
                captureId: capture.id,
                status: capture.status,
            }),
        };
     } catch (error) {
        console.error(
            "Capture Payment Payment Error:",
            error
        );
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: "Internal Server error "
            }),
        };
     }
};