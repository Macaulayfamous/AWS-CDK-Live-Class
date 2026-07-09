
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DetailType } from "aws-cdk-lib/aws-codestarnotifications";
import { APIGatewayProxyHandlerV2 } from "aws-lambda";

const s3Client = new S3Client({});

interface UploadUrlBody{
    fileName: string ;
    fileType: string;
}

export const handler: APIGatewayProxyHandlerV2 =  async (event) =>{
     try {
        if(!event.body){
            return {
                statusCode: 400,
                body: JSON.stringify({message : "Missing request body"}),
            };
        }

        const {fileName, fileType} = JSON.parse(event.body) as UploadUrlBody;

        if(!fileName || !fileType){
            return {
                statusCode: 400,
                body: JSON.stringify({
                    message: "all fields are required"
                }),
            }
        }
        const command = new PutObjectCommand({
            Bucket: process.env.BUCKET_NAME,
            Key: fileName,
            ContentType: fileType,
        });

        const uploadUrl = await getSignedUrl(s3Client, command, {
            expiresIn: 3600
        });

     return {
        statusCode: 200,
        body: JSON.stringify({
            message: "upload url generated successfully",
            uploadUrl,
        })
     }    

     } catch (error: any) {
         return {
            statusCode: 500,
            body: JSON.stringify({
                message: error.name,
                details: error.message
            }),
         };
     }
};