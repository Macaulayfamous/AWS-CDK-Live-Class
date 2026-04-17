import {S3Handler }  from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {DynamoDBDocumentClient, PutCommand}  from "@aws-sdk/lib-dynamodb";

const  dynamodbClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamodbClient);

export const handler: S3Handler = async (event) =>{
    try {
        const tableName = process.env.DYNAMODB_TABLE;
        const bucketName = process.env.BUCKET_NAME;
        const region = process.env.REGION_NAME;
        
        for(const record of event.Records){
            const fileName = record.s3.object.key;
            const imageUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${fileName}`;

            await docClient.send(
                new PutCommand({
                  TableName: tableName,
                  Item: {
                    fileName,
                    imageUrl,
                    uploadedAt: new Date().toISOString(),
                  },  
                })
            );
        }

    } catch (error) {
         throw error;
    }
}