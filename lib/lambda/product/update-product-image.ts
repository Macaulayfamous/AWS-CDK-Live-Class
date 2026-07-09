import {
  DynamoDBClient,
  UpdateItemCommand,
  ScanCommand,
} from "@aws-sdk/client-dynamodb";

import { S3Handler } from "aws-lambda";

const dynamodbClient = new DynamoDBClient({});

export const handler: S3Handler = async (event) => {
  try {
    const record = event.Records[0];

    const bucketName = record.s3.bucket.name;
    const imageKey = decodeURIComponent(
      record.s3.object.key.replace(/\+/g, " ")
    );

    const imageUrl = `https://${bucketName}.s3.amazonaws.com/${imageKey}`;

    const scanResult = await dynamodbClient.send(
      new ScanCommand({
        TableName: process.env.PRODUCTS_TABLE_NAME!,
        FilterExpression: "imageKey = :imageKey",
        ExpressionAttributeValues: {
          ":imageKey": { S: imageKey },
        },
      })
    );

    if (!scanResult.Items || scanResult.Items.length === 0) {
      console.log("No product found for imageKey:", imageKey);
      return;
    }

    const productId = scanResult.Items[0].productId.S as string;

    await dynamodbClient.send(
      new UpdateItemCommand({
        TableName: process.env.PRODUCTS_TABLE_NAME!,
        Key: {
          productId: { S: productId },
        },
        UpdateExpression:
          "SET imageUrl = :imageUrl, imageUploaded = :imageUploaded, updatedAt = :updatedAt",
        ExpressionAttributeValues: {
          ":imageUrl": { S: imageUrl },
          ":imageUploaded": { BOOL: true },
          ":updatedAt": { S: new Date().toISOString() },
        },
      })
    );

    console.log("Product image updated:", productId);
  } catch (error) {
    console.error("S3 image update failed:", error);
    throw error;
  }
};