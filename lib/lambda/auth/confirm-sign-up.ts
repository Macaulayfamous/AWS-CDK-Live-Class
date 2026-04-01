import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { CognitoIdentityProviderClient, ConfirmSignUpCommand } from "@aws-sdk/client-cognito-identity-provider";

interface ConfirmSignUpBody {
    email: string;
    code: string;
}

const cognito = new CognitoIdentityProviderClient({});

export const handler: APIGatewayProxyHandlerV2 = async (event) =>{
    try {
        if(!event.body){
            return {
                statusCode: 400,
                body: JSON.stringify({message: "Missng request body"}),
            };
        }

        const {email, code } = JSON.parse(event.body) as ConfirmSignUpBody;
        if(!email || !code){
            return {
                statusCode: 400,
                body: JSON.stringify({
                    message: "email and code are required",
                }),
            };
        }

      await   cognito.send(new ConfirmSignUpCommand({
        ClientId: process.env.USER_POOL_CLIENT!,
        Username:email,
        ConfirmationCode:code,
       }));

       return {
        statusCode: 200,
        body: JSON.stringify({
            message: "Account confirmed successfully",
        }),
       };
    } catch (error: any) {
        return {
            statusCode: 500,
            body: JSON.stringify({
                message: error.name || "InternalServerError",
                detail: error.message || "Something went wrong",
            }),
        };
    }
};