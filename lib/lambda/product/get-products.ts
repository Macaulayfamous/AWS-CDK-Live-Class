
import {
    DynamoDBClient,
    ScanCommand,
} from "@aws-sdk/client-dynamodb";

import { APIGatewayProxyHandlerV2 } from "aws-lambda";

const dynamodbClient = new DynamoDBClient({});

export const handler: APIGatewayProxyHandlerV2 = async () => {
    try {
     const result =   await dynamodbClient.send( new ScanCommand({
            TableName: process.env.DYNAMODB_TABLE,
        }));

       const products = result.Items?.map((item) => ({
            id: item.id,
            category: item.category,
            productPrice: item.productPrice.N,
            productName: item.productName,
            description: item.description,
            vendor: item.vendor?.S,
            approved: item.approved?.BOOL,
            imageUrl: item.imageUrl?.S,
            createdAt: item.createdAt?.S,
       })) ?? [];

       return {
        statusCode: 200,
        body: JSON.stringify({
            message: "Products fetched successfully",
            products,
        }),
       };
    } catch (error:any) {
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: error.name,
                details: error.message
            })
        }
    }

}