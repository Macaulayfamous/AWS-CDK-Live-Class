//Import the AWS CDK library to create stacks and resources
import * as cdk from 'aws-cdk-lib';
//Import Construct, the base class for all CDK building blocks
import { Construct } from 'constructs';

//Import Cognito module to create authentication resources
import * as cognito from 'aws-cdk-lib/aws-cognito';

import * as lambda from "aws-cdk-lib/aws-lambda";

//Import Nodejsfunction so CDK can bundle typeScript
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';

//Import path so we can point to the lambda file
import * as path from "path";

import * as apigateway  from  'aws-cdk-lib/aws-apigateway';

//Define a stack that will contain our user authentication resources
export class UsersStack extends cdk.Stack{
    constructor(scope:Construct, id: string, props?: cdk.StackProps){

        super(scope, id, props);

        //Create a cognito User Pool
        const userPool = new cognito.UserPool(this, "UsersPool",{
            //Allow users to sign up themselves
            selfSignUpEnabled: true,
            //Allow users to sign using email
            signInAliases: {email: true},

            //Automaticaly verify user email
            autoVerify: {email: true},
        });
   //Create a User Pool client (Used by apps and webs to connect to the User Pool)
   const userPoolClient = new cognito.UserPoolClient(this, "UsersPoolClient",{
    userPool,//attach the client to the User Pool
    generateSecret:false,

    //allow users to sign in with email and password
    authFlows:{
      userPassword:true,
    },
   });

   //create the confirmforgotpassword function
     const confirmForgotPasswordFunction = new nodejs.NodejsFunction(this, "confirmForgotPasswordFunction",{
      runtime: lambda.Runtime.NODEJS_24_X,
      //point to the sign up lambda file
      entry: path.join(__dirname, 'lambda/auth/confirm-forgot-password.ts'),
      handler: "handler",

      environment:{
        USER_POOL_CLIENT: userPoolClient.userPoolClientId,
      },
    });
   
   //Create the signup lambda function
    const signUpFunction = new nodejs.NodejsFunction(this, "signUpFunction",{
      runtime: lambda.Runtime.NODEJS_24_X,
      //point to the sign up lambda file
      entry: path.join(__dirname, 'lambda/auth/signup.ts'),
      handler: "handler",

      environment:{
        USER_POOL_CLIENT: userPoolClient.userPoolClientId,
      },
    });

    //create forgot password function
    const forgotPasswordFunction = new nodejs.NodejsFunction(this, "forgotPasswordFunction",{
      runtime: lambda.Runtime.NODEJS_24_X,
      //point to the sign up lambda file
      entry: path.join(__dirname, 'lambda/auth/forgot-password.ts'),
      handler: "handler",

      environment:{
        USER_POOL_CLIENT: userPoolClient.userPoolClientId,
      },
    });

    //Create the confirm sign up lambda

    const confirmSignUpFunction = new nodejs.NodejsFunction(
      this,
      "confirmSignUpFunction",{
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(__dirname, 'lambda/auth/confirm-sign-up.ts'),
        handler: "handler",
        environment: {
          USER_POOL_CLIENT : userPoolClient.userPoolClientId,
        },
      }
    );

    //Create the sign in lambda function 
    const signInFunction = new nodejs.NodejsFunction(this, 'signInFunction',{
     runtime: lambda.Runtime.NODEJS_24_X,
     entry: path.join(__dirname, "lambda/auth/signin.ts"),
     handler: "handler",
     environment: {
      USER_POOL_CLIENT: userPoolClient.userPoolClientId,
     } ,
    });

    //Create a Rest API so the frontend can call the our lambda  functions
    const api = new apigateway.RestApi(this, "UsersApi",{
      restApiName: "Users Service",
      description: "API for user auth",
    });

    //Create a /signup route under the API route
    const signUpReource = api.root.addResource('signup');
    const confirmSignUpResource = api.root.addResource('confirm-signup');
    const signInResource = api.root.addResource('signin');
    const fogotPasswordResource = api.root.addResource('forgot-password');
    const confirmForgotPasswordResource = api.root.addResource('confirm-forgot-password');



    //Connect POST to the sign up
    signUpReource.addMethod('POST', new apigateway.LambdaIntegration(signUpFunction));
    fogotPasswordResource.addMethod('POST', new apigateway.LambdaIntegration(forgotPasswordFunction));
    confirmForgotPasswordResource.addMethod('POST', new apigateway.LambdaIntegration(confirmForgotPasswordFunction));
    //connect post to /signin
    signInResource.addMethod(
      "POST",
      new apigateway.LambdaIntegration(signInFunction)
    );

    //Connect Post to the confirm
    confirmSignUpResource.addMethod(
      "POST",
      new apigateway.LambdaIntegration(confirmSignUpFunction)
    );

   new cdk.CfnOutput(this, "UserPoolId", {
    value: userPool.userPoolId,
   });

   ///User Pool CLient id
   new cdk.CfnOutput(this,'UserPoolClientId', {
    value: userPoolClient.userPoolClientId,
   });

  //output the lambd function name
  new cdk.CfnOutput(this, "signUpLambdaName",{
    value: signUpFunction.functionName,
  });

  //oute the sign up api endpoint after deployment
  new cdk.CfnOutput(this, "SignupApiUrl",{
    value: `${api.url}signup`,
  });

  new cdk.CfnOutput(this, 'ConfirmSignUpUrl',{
    value: `${api.url}confirm-signup`,
  });

  new cdk.CfnOutput(this, "signinAPiUrl", {
    value: `${api.url}signin`
  });

   new cdk.CfnOutput(this, "fogotPasswordUrl", {
    value: `${api.url}forgot-password`
  });

   new cdk.CfnOutput(this, "confirmForgotPasswordUrl", {
    value: `${api.url}confirm-forgot-password`
  });
    }
}