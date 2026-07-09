import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  AdminGetUserCommand,
} from "@aws-sdk/client-cognito-identity-provider";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";

interface VendorConfirmSignUpBody {
  email: string;
  code: string;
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

    const { email, code } = JSON.parse(event.body) as VendorConfirmSignUpBody;

    const cleanEmail = email?.trim().toLowerCase();
    const cleanCode = code?.trim();

    if (!cleanEmail || !cleanCode) {
      return {
        statusCode: 400,
        body: JSON.stringify({
          message: "email and code are required",
        }),
      };
    }

    const clientId = process.env.USER_POOL_CLIENT_ID;
    const userPoolId = process.env.USER_POOL_ID;
    const vendorsTableName = process.env.VENDORS_TABLE_NAME;

    if (!clientId || !userPoolId || !vendorsTableName) {
      return {
        statusCode: 500,
        body: JSON.stringify({
          message: "MissingEnvironmentVariable",
          details:
            "USER_POOL_CLIENT_ID, USER_POOL_ID, or VENDORS_TABLE_NAME is missing",
        }),
      };
    }

    try {
      await cognito.send(
        new ConfirmSignUpCommand({
          ClientId: clientId,
          Username: cleanEmail,
          ConfirmationCode: cleanCode,
        })
      );

      console.log("ConfirmSignUp succeeded");
    } catch (error: any) {
      if (
        error.name === "NotAuthorizedException" &&
        error.message?.includes("Current status is CONFIRMED")
      ) {
        console.log("User already confirmed, continuing...");
      } else {
        throw error;
      }
    }

    const user = await cognito.send(
      new AdminGetUserCommand({
        UserPoolId: userPoolId,
        Username: cleanEmail,
      })
    );

    const userSub = user.UserAttributes?.find(
      (attr) => attr.Name === "sub"
    )?.Value;

    if (!userSub) {
      return {
        statusCode: 500,
        body: JSON.stringify({
          message: "UserSubNotFound",
          details: "Could not find Cognito user sub after confirmation",
        }),
      };
    }

    await dynamo.send(
      new UpdateCommand({
        TableName: vendorsTableName,
        Key: {
          vendorId: userSub,
        },
        UpdateExpression:
          "SET #status = :status, userConfirmed = :userConfirmed, updatedAt = :updatedAt",
        ExpressionAttributeNames: {
          "#status": "status",
        },
        ExpressionAttributeValues: {
          ":status": "active",
          ":userConfirmed": true,
          ":updatedAt": new Date().toISOString(),
        },
      })
    );

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: "Vendor account confirmed successfully",
        vendorId: userSub,
      }),
    };
  } catch (error: any) {
    console.error("Vendor confirm signup error:", error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        message: error.name || "InternalServerError",
        details: error.message || "Something went wrong",
      }),
    };
  }
};