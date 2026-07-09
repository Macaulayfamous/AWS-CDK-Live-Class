import { S3Client, PutObjectCommand}  from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { APIGatewayProxyHandler } from "aws-lambda";
import { randomUUID } from 'crypto';

const s3Client = new S3Client({});
const dynamodbClient = new DynamoDBClient({});

interface UploadUrlBody{
    fileName: string;
    fileType: string;
    category: string;
    productName: string ;
    description:string,
    quantity: number;
    inStock: number;
    productPrice: number;
}

export const handler: APIGatewayProxyHandler = async (event)=>{
     try {
        //UPDATED: get logged-in user details  from Cognito JWT
        const claims = event.requestContext.authorizer?.claims;
        const vendorId = claims?.sub as string | undefined;
        const groups = claims?.["cognito:groups"] as string | undefined;
        if(!vendorId){
            return {
                
                    statusCode: 401,
                    body: JSON.stringify({message: "Unauthorized"}),
                };
           
        }
       //UPDATE: ONLY VENDORS GROUP CAN UPLOAD PRODUCTS
       if(!String(groups).includes("Vendors")){
         return {
            statusCode: 403,
            body: JSON.stringify({message: "Only vendors can upload products, please upgrade"}),
         };
       }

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
            quantity,
            productPrice,
            
        }  = JSON.parse(event.body) as UploadUrlBody;

        if(!fileName || !fileType ||
            !category || !productName
            || !description || !quantity
            || !productPrice 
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
                quanity: {N: quantity.toString()},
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

