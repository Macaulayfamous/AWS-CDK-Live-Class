import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  AdminAddUserToGroupCommand,
} from "@aws-sdk/client-cognito-identity-provider";

interface SignUpBody {
  email: string;
  password: string;
  fullName: string;
}

const cognito = new CognitoIdentityProviderClient({});

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ message: "Missing request body" }),
      };
    }

    const { email, password, fullName } = JSON.parse(event.body) as SignUpBody;

    if (!email || !password || !fullName) {
      return {
        statusCode: 400,
        body: JSON.stringify({
          message: "email, password, and fullName are required",
        }),
      };
    }

    const response = await cognito.send(
      new SignUpCommand({
        ClientId: process.env.USER_POOL_CLIENT!,
        Username: email,
        Password: password,
        UserAttributes: [
          { Name: "email", Value: email },
          { Name: "name", Value: fullName },
        ],
      })
    );

    //This sign up api is for normal users, so add them to Customers group
    await cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: process.env.USER_POOL_ID!,
        Username: email,
        GroupName: "Customers",
      })
    );

    return {
      statusCode: 201,
      body: JSON.stringify({
        message: "User registered successfully",
        userSub: response.UserSub,
        userConfirmed: response.UserConfirmed,
        group: "Customers"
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