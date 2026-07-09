import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { CognitoIdentityProviderClient, InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";

interface VendorSignInBody{
    email:string;
    password: string;
}
const cognito = new CognitoIdentityProviderClient({});

export const handler: APIGatewayProxyHandlerV2 = async (event)=>{
    try {
       //chec if the required body exists
       if(!event.body){
        return {
            statusCode: 400,
            body: JSON.stringify({messsage: "Missing  request body"}),
        };
       } 

       //Extract email and password from the  request
       const {email, password} = JSON.parse(event.body) as VendorSignInBody;
       if(!email || !password){
          return {
            statusCode: 400,
            body: JSON.stringify({
                message: "email and password are required",
            }),
          };
       }

       //send authentication request to  Cognito
       const response = await cognito.send( new InitiateAuthCommand({
        ClientId: process.env.USER_POOL_CLIENT!,
        AuthFlow: "USER_PASSWORD_AUTH",
        AuthParameters: {
            USERNAME: email,
            PASSWORD: password,
        },
       }));

       return {
        statusCode: 200,
        body: JSON.stringify({
            message: "Login successfull",
            accessToken: response.AuthenticationResult?.AccessToken,
            idToken: response.AuthenticationResult?.IdToken,
            refreshToken: response.AuthenticationResult?.RefreshToken,
        }),
       };


    } catch (error: any) {
        return {
            statusCode: 401,
            body: JSON.stringify({
                message: error.name || "AuthenticationFailed",
                details: error.message || "Invalid login credentials",
            }),
        };
    }
};