
import { DynamoDBClient, UpdateItemCommand, ScanCommand } from "@aws-sdk/client-dynamodb";

import { S3Handler } from "aws-lambda";

const dynamodbClient = new DynamoDBClient({});

export const handler: S3Handler = async (event) =>{
    try {
        const record = event.Records[0];
        const bucketName = record.s3.bucket.name;

        const fileName = record.s3.object.key;

        const imageUrl = `https://${bucketName}.s3.amaozonaws.com/${fileName}`;

        const scanResult = await dynamodbClient.send(
            new ScanCommand({
                TableName: process.env.DYNAMODB_TABLE,
                FilterExpression: "fileName = :fileName",
                ExpressionAttributeValues:{
                    ":fileName": {S: fileName},
                },
            })
        );

        if(!scanResult.Items || scanResult.Items.length ==0){
            return;
        }

        const productId = scanResult.Items[0].id.S as string;

        await dynamodbClient.send(
            new UpdateItemCommand({
                TableName: process.env.DYNAMODB_TABLE,
                Key:{
                    id: {S: productId},
                },

                UpdateExpression: 'SET imageUrl = :imageUrl',
                ExpressionAttributeValues:{
                    ":imageUrl": {S: imageUrl },
                }
            })
        );

    } catch (error) {
        throw error;
    }
}