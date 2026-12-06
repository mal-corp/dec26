from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field, ConfigDict
from threading import Lock
import re

app = FastAPI(title='E2EE Lab relay')
rooms = {}
lock = Lock()

class Envelope(BaseModel):
    model_config = ConfigDict(extra='forbid')
    v: int = Field(ge=1, le=1)
    room: str = Field(pattern=r'^[A-Za-z0-9_-]{1,64}$')
    sender: str = Field(min_length=1, max_length=64)
    id: str = Field(pattern=r'^[a-f0-9-]{36}$')
    iv: str = Field(pattern=r'^[a-f0-9]{24}$')
    ciphertext: str = Field(min_length=32, max_length=131104, pattern=r'^[a-f0-9]+$')

def check_room(room):
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,64}', room):
        raise HTTPException(400, 'Invalid room')

@app.get('/health')
def health():
    return {'status': 'ok'}

@app.post('/rooms/{room}', status_code=201)
def post(room: str, message: Envelope):
    check_room(room)
    if room != message.room or len(message.ciphertext) % 2:
        raise HTTPException(400, 'Invalid envelope')
    with lock:
        if room not in rooms and len(rooms) >= 32:
            raise HTTPException(507, 'Lab room limit')
        entries = rooms.setdefault(room, [])
        if len(entries) >= 500:
            raise HTTPException(507, 'Lab message limit; restart relay')
        if any(e['message']['id'] == message.id for e in entries):
            raise HTTPException(409, 'Duplicate ID')
        item = {'seq': len(entries)+1, 'message': message.model_dump()}
        entries.append(item)
        return {'seq': item['seq']}

@app.get('/rooms/{room}')
def get(room: str, after: int = Query(0, ge=0)):
    check_room(room)
    with lock:
        return {'items': [e for e in rooms.get(room, []) if e['seq'] > after][:100]}
