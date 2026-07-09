import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  AdminAddUserToGroupCommand,
} from "@aws-sdk/client-cognito-identity-provider";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { group } from "console";

interface VendorSignUpBody {
  email: string;
  password: string;
  fullName: string;
}



const cognito = new CognitoIdentityProviderClient({});
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ message: "Missing request body" }),
      };
    }

    const { email, password, fullName } = JSON.parse(event.body) as VendorSignUpBody;

    if (!email || !password || !fullName )  {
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
        GroupName: "Vendors",
      })
    );

    await dynamo.send(
      new PutCommand({
        TableName: process.env.VENDORS_TABLE_NAME!,
        Item: {
          vendorId: response.UserSub,
          email,
          fullName,
          group: "Vendors",
          status: "pending_confirmation",
          userConfirmed: response.UserConfirmed,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      })
    )

    return {
      statusCode: 201,
      body: JSON.stringify({
        message: "Vendor registered successfully",
        userSub: response.UserSub,
        userConfirmed: response.UserConfirmed,
        group: "Vendors"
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