//Import the AWS CDK library 
import * as cdk from 'aws-cdk-lib';

//Import Out UsersStack where we defined the Cognito resources
import { UsersStack } from '../lib/users-stack';
import { AdsStack } from '../lib/ads-stack';
import { ProductStack } from '../lib/product-stack';
import { OrderStack } from '../lib/orders-stack';
import { CategoryStack } from '../lib/category-stack';
//Create a new CDK application
//the App is the root container for all stacks 
const app = new cdk.App();

new UsersStack(
  app,//scope = where the stack lives(inside the cdk app)
  'UsersStack', //id = the unique name of the stack
   {
    //props = additional information
    env:{
      account:'398564003117',
      region: "eu-north-1",
    },
   }  
)

new AdsStack(
  app,//scope = where the stack lives(inside the cdk app)
  'AdsStack', //id = the unique name of the stack
   {
    //props = additional information
    env:{
      account:'398564003117',
      region: "eu-north-1",
    },
   }  
)

new ProductStack(
  app,//scope = where the stack lives(inside the cdk app)
  'ProductStack', //id = the unique name of the stack
   {
    //props = additional information
    env:{
      account:'398564003117',
      region: "eu-north-1",
    },
   }  
   
)

new OrderStack(
  app,//scope = where the stack lives(inside the cdk app)
  'OrderStack', //id = the unique name of the stack
   {
    //props = additional information
    env:{
      account:'398564003117',
      region: "eu-north-1",
    },
   }  


   
)

new CategoryStack(
  app,//scope = where the stack lives(inside the cdk app)
  'CategoryStack', //id = the unique name of the stack
   {
    //props = additional information
    env:{
      account:'398564003117',
      region: "eu-north-1",
    },
   }  


   
)