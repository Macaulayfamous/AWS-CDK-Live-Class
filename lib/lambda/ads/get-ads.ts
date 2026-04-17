import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";

const dynamodbClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamodbClient);

export const handler : APIGatewayProxyHandlerV2 = async () =>{
    try {
        const tableName = process.env.DYNAMODB_TABLE;
        if(!tableName){
            return {
                statusCode: 500,
                body: JSON.stringify({message: "Dynamodb table is not set"}),
            };
        }
    const result =  await docClient.send(new ScanCommand({
       TableName: tableName,      
      }));

      return {
        statusCode: 200,
        body: JSON.stringify({
            message: "Ads fetched succesfully",
            data: result.Items ?? [],
        }),
      };

    } catch (error: any) {
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: "Failed to fetch ads",
            }),
        };
    }
};
