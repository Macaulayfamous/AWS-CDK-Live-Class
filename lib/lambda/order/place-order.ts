import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

// Initialize the clients outside the handler for better performance
const client = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(client);

interface PlaceOrderBody {
    customerId: string;
    vendorId: string;
    productId: string;
    productName: string;
    quantity: number;
    price: number;
    deliveryAddress: string;
    phoneNumber: string;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
    try {
        if (!event.body) {
            return {
                statusCode: 400,
                body: JSON.stringify({ message: "missing request body" }),
            };
        }

        const body = JSON.parse(event.body) as PlaceOrderBody;
        if(
            !body.customerId ||
            !body.vendorId ||
            !body.productId ||
            !body.productName ||
            !body.quantity ||
            body.quantity <=0 ||
            !body.price ||
            !body.deliveryAddress ||
            !body.phoneNumber
        ) {
            return{
                statusCode: 400,
                body: JSON.stringify({
                    message:"Invalid order details",
                }),
            };
        }

        const id = randomUUID();
        const orderItem = {
            id,
            ...body,
            status:"PENDING",
            createdAt: new Date().toISOString(),
        };

        //ACID Transaction
        //Atomicity -> Stock deduction and order creation or fail together
        //Consistency => Prevents Invalid orders and negative stock.#
        //Isolation => Prevents two customers from purchasing the same stock
        //Durability => Successfull changes are permanatly stored in dynamodb

         await ddbDocClient.send(
            new TransactWriteCommand({
                TransactItems: [
                    {
                        Update: {
                            TableName: process.env.PRODUCTS_TABLE_NAME,
                            Key: {
                                id: body.productId
                            },

                            //Reduce available stock
                            UpdateExpression: "SET quantity = quantity - :qty",
                            //Product must exist and must be approved, and have enough stock

                          ConditionExpression: 
                          "attribute_exists(id) AND quantity >= :qty AND approved = :approved",   

                          ExpressionAttributeValues:{
                            ":qty": body.quantity,
                            ":approved":true,
                          },
                        },
                    },
                    {
                        Put:{
                            TableName: process.env.ORDERS_TABLE_NAME,
                            Item: orderItem,
                        },
                    },
                ],
            })
         );

         return {
            statusCode: 201,
            body: JSON.stringify({
                message: "Order placed successfully",
                id,
            }),
         };
    } catch (error) {
        console.error(error);
        return {
            statusCode: 500,
            body: JSON.stringify({ message: "Internal server error" }),
        };
    }
};