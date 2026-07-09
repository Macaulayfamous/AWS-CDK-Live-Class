
import { APIGatewayProxyHandlerV2 } from "aws-lambda";

//This is the request body we expect from the frontend

interface CreatePayPalPaymentBody{
    orderId: string;
    amount : number;
}

///This is the shape of access token response from paypal
//we need the access token before paypal allows us to create an order

interface PayPalAccessTokenResponse {
    access_token : string;
}


interface PayPalLink {
    href: string;
    rel: string;
    method: string;
}

//This is paypal order response we care about ..
interface PayPalOrderResponse {
    id:string,
    status: string,
    links: PayPalLink[];
}



///This function gets permission from paypal
/// paypal requires us to change our client id and secret for an access token
///that token is then used to call other paypal api
async function getPayPalAccessToken(): Promise<string>{
    const auth = Buffer.from(
        `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
    ).toString("base64");

    const response = await fetch(
        'https://api-m.sandbox.paypal.com/v1/oauth2/token',{
           method: "POST",
           headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
           } ,

           body: "grant_type=client_credentials",
        }
    );

    const data  = (await response.json()) as PayPalAccessTokenResponse;
    if(!response.ok){
        throw new Error('Failed to get PayPal access token');
    }

    return data.access_token;
}

//This function creates a paypal checkout order.
//we call this after our app order has bee created
//paypal return an id that the frontend  can use to complete payment.

async function createPayPalOrder(
    amount: number
): Promise<PayPalOrderResponse>{
    const accessToken = await getPayPalAccessToken();

    const response = await fetch(
        "https://api-m.sandbox.paypal.com/v2/checkout/orders",{
            method:"POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type":"application/json",
            },
            body: JSON.stringify({
               intent: "CAPTURE",
               purchase_units: [
                {
                    amount: {
                        currency_code: "USD",
                        value: amount.toFixed(2),
                    },
                },
               ] ,
               application_context: {
                return_url: "https://example.com/payment-success",
                cancel_url: "https://example.com/payment-cancel",
                user_action: "PAY_NOW"
               }
            })
        }
    );
  const data  =(await response.json()) as PayPalOrderResponse;
  if(!response.ok){
    throw new Error("Failed to create paypal order");
  }
  return data;
}

///This is the lambda entry point.
//API  Gateway send ths request 
//the function validates the request, creates a paypal order.
//then returns the paypla order id to the frontend
export const handler: APIGatewayProxyHandlerV2 = async (event)=>{
  try {
    //Every POST request must have a body
    if(!event.body){
        return {
            statusCode: 400,
            body: JSON.stringify({message:" missing request body"}),
        };
    }

    //convert the JSON string from API gateway into JAVASCRIPT OBJECT
    const body = JSON.parse(event.body) as CreatePayPalPaymentBody;

    if(!body.orderId || !body.amount || body.amount <=0){
        return {
            statusCode: 400,
            body: JSON.stringify({
                message: "all fields are required",
            }),
        };
    }

    //Create the paypal checkout order 
   //at this point, payment is not completed yet
   //paypal only create the payment session
    const paypalOrder = await createPayPalOrder(body.amount);
    const approvalUrl = paypalOrder.links.find(
        (link) => link.rel === 'approve'
    )?.href;
    //return paypal order id 

    return {
        statusCode: 201,
        body: JSON.stringify({
            message: "Paypal payment created successfully",
            orderId: body.orderId,
            paypalOrderId: paypalOrder.id,
            status: paypalOrder.status ,
            approvalUrl
        }),
    };
  } catch (error) {
      console.error("Create PayPal Payment Error:", error);

    return {
        statusCode: 500,
        body: JSON.stringify({
            message:"Internal server error",
        }),
    };
  }
}