from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List
import uuid
from datetime import datetime
import httpx
import asyncio


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class ChatMessage(BaseModel):
    message: str
    persona: str = "PM"
    product: str = "General"
    sessionId: str = None
    ptsToken: str = None

class SessionInitRequest(BaseModel):
    product: str
    ptsToken: str

class SessionInitResponse(BaseModel):
    sessionId: str = None
    success: bool = True
    error: str = None

class ChatResponse(BaseModel):
    response: str
    success: bool = True
    error: str = None

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

@api_router.post("/initialize-session", response_model=SessionInitResponse)
async def initialize_session(request: SessionInitRequest):
    """
    Initialize a chat session with Planview API to get sessionId
    """
    planview_init_url = "https://aicopilot.planview.com/api/chat/initialize"
    
    # Prepare the initialization request body
    init_body = {
        "roleDescription": "You are Planview Copilot. Your job is to interpret Planview datasets and use them to answer the user's questions. Use the datasets below as context for your answer. Only answer questions related to the datasets below. Explain how any data or referenced trends are related to business outcomes. Provide numeric examples that support your answer. Your answer may refer to the conversation history. If you need more information from the user, ask for it. If you don't know the answer, don't try to make up an answer. Use complete sentences. Limit the use of bullet points. Today's date is 9/26/2025. You are an expert in Project Porfolio Management and PMBOK. Try to link your answers to PMBOK when relevant.",
        "extensions": [
            {
                "id": "Adaptivework CSC Content",
                "version": "1",
                "parameters": {
                    "basePath": "llms-us-west-2.planview-prod.io"
                },
                "resetChatHistoryOnParameterChange": []
            },
            {
                "id": "Adaptivework Agent",
                "version": "2",
                "parameters": {
                    "context": {
                        "ProjectManager": [
                            "9.811788609.39973633"
                        ],
                        "dataUrl": "https://api2.clarizen.com/HybridSolutions/api/v2/data/entityQuery"
                    }
                },
                "resetChatHistoryOnParameterChange": []
            }
        ],
        "copilotConfig": {
            "performanceStrategy": "TURBO"
        }
    }
    
    try:
        async with httpx.AsyncClient(timeout=60.0) as client_http:
            response = await client_http.post(
                planview_init_url,
                json=init_body,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {request.ptsToken}",
                    "Accept": "application/json",
                    "copilot-host-application-id": request.product
                }
            )
            
            if response.status_code == 200:
                response_data = response.json()
                session_id = response_data.get('sessionId')
                
                if session_id:
                    return SessionInitResponse(sessionId=session_id, success=True)
                else:
                    return SessionInitResponse(
                        success=False,
                        error="No sessionId returned from Planview API"
                    )
            else:
                error_text = response.text if response.text else f"HTTP {response.status_code}"
                return SessionInitResponse(
                    success=False,
                    error=f"Planview API error: {error_text}"
                )
                
    except httpx.TimeoutException:
        return SessionInitResponse(
            success=False,
            error="Request timeout while initializing session"
        )
    except Exception as e:
        logger.error(f"Error initializing session: {str(e)}")
        return SessionInitResponse(
            success=False,
            error=f"Session initialization failed: {str(e)}"
        )

@api_router.post("/ask", response_model=ChatResponse)
async def ask_question(message: ChatMessage):
    """
    Proxy endpoint that forwards questions to the external API using sessionId and PTS token
    """
    external_api_url = "https://sinuate-fifthly-tyree.ngrok-free.dev/ask"
    
    # Validate required parameters
    if not message.sessionId:
        return ChatResponse(
            response="Session not initialized. Please refresh the page and try again.",
            success=False,
            error="Missing sessionId"
        )
    
    if not message.ptsToken:
        return ChatResponse(
            response="PTS token not provided. Please configure tokens in settings.",
            success=False,
            error="Missing PTS token"
        )
    
    try:
        async with httpx.AsyncClient(timeout=600.0) as client_http:  # 10 minute timeout
            response = await client_http.post(
                external_api_url,
                json={
                    "query": message.message,
                    "persona": message.persona,
                    "product": message.product,
                    "sessionId": message.sessionId
                },
                headers={
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "Authorization": f"Bearer {message.ptsToken}"
                }
            )
            
            if response.status_code == 200:
                response_data = response.json()
                # Handle different possible response formats
                if isinstance(response_data, dict):
                    bot_response = response_data.get('response', response_data.get('message', str(response_data)))
                else:
                    bot_response = str(response_data)
                
                return ChatResponse(response=bot_response, success=True)
            else:
                error_msg = f"External API returned status {response.status_code}"
                return ChatResponse(
                    response="Sorry, I'm having trouble connecting right now. Please try again later.",
                    success=False,
                    error=error_msg
                )
                
    except httpx.TimeoutException:
        return ChatResponse(
            response="Sorry, the request timed out. Please try again later.",
            success=False,
            error="Request timeout"
        )
    except Exception as e:
        logger.error(f"Error calling external API: {str(e)}")
        return ChatResponse(
            response="Sorry, something went wrong. Please try again later.",
            success=False,
            error=str(e)
        )

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
