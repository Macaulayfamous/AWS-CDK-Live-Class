import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { CognitoIdentityProviderClient, ForgotPasswordCommand } from "@aws-sdk/client-cognito-identity-provider";


interface ForgotPasswordBody{
    email: string;
}

const cognito = new CognitoIdentityProviderClient({});

export const handler: APIGatewayProxyHandlerV2 = async (event) =>{
    try {
        if(!event.body){
            return {
                statusCode: 400,
                body: JSON.stringify({message:  "Missing request body"}),
            };
        }

        const {email} = JSON.parse(event.body) as ForgotPasswordBody;
        if(!email){
            return {
                statusCode: 400,
                body: JSON.stringify({message: "email is required"}),
            };
        }
        await cognito.send(new ForgotPasswordCommand({
           ClientId: process.env.USER_POOL_CLIENT,
           Username:email, 
        }));


        return {
            statusCode: 200,
            body: JSON.stringify({
                message: "Password reset code sent successfully",
            }),
        };
    } catch (error: any) {
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: error.name || "InternalServerError",
                details: error.message || "Something went wrong",
            }),
        };
    }
};