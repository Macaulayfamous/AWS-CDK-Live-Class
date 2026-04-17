import { S3Client, PutObjectCommand}  from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { randomUUID } from 'crypto';

const s3Client = new S3Client({});
const dynamodbClient = new DynamoDBClient({});

interface UploadUrlBody{
    fileName: string;
    fileType: string;
    category: string;
    productName: string ;
    description:string,
    quanity: number;
    instock: number;
    productPrice: number;
    vendorId: string;
}

export const handler: APIGatewayProxyHandlerV2 = async (event)=>{
     try {
        if(!event.body){
            return {
                statusCode: 400,
                body: JSON.stringify({message: " missing request body"}),
            };
        }

        const {
            fileName, 
            fileType, 
            category,
            productName,
            description, 
            quanity,
            productPrice,
            vendorId
        }  = JSON.parse(event.body) as UploadUrlBody;

        if(!fileName || !fileType ||
            !category || !productName
            || !description || !quanity
            || !productPrice || !vendorId
        )  {
            return {
                statusCode: 400,
                body: JSON.stringify({message: "All fields are required"}),
            };
        }  

        const command = new PutObjectCommand({
            Bucket: process.env.BUCKET_NAME,
            Key: fileName,
            ContentType: fileType,
        });


        const uploadUrl = await getSignedUrl(s3Client, command, {
            expiresIn: 3600,
        });

        const productId = randomUUID();

        await dynamodbClient.send(new PutItemCommand({
            TableName: process.env.DYNAMODB_TABLE,
            Item: {
                id: {S: productId},
                fileName: {S: fileName},
                category: {S: category},
                productName: {S: productName},
                productPrice: {N: productPrice.toString()},
                description : {S: description},
                quanity: {N: quanity.toString()},
                vendorId: {S: vendorId},
                approved: {BOOL: false},
                createdAt: {S: new Date().toISOString()},
            },
        }));

        return {
            statusCode: 200,
            body: JSON.stringify({
               message: "Upload Url Generated successfully",
               uploadUrl,
               productId, 
            })
        }
     } catch (error:any) {
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: error.name,
                details: error.message
            }),

        };
     }
};

