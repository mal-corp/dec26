from fastapi.testclient import TestClient
from server.app import app, rooms
from uuid import uuid4

def test_relay():
    rooms.clear()
    c=TestClient(app)
    m={'v':1,'room':'lab','sender':'Alice','id':str(uuid4()),'iv':'ab'*12,'ciphertext':'ab'*16}
    assert c.get('/health').json()=={'status':'ok'}
    assert c.post('/rooms/lab',json=m).status_code==201
    assert c.get('/rooms/lab').json()['items'][0]['message']==m
    assert c.get('/rooms/lab?after=1').json()['items']==[]
    assert c.post('/rooms/lab',json=m).status_code==409
    assert c.post('/rooms/other',json=m).status_code==400
    assert c.post('/rooms/lab',json={**m,'plaintext':'bad'}).status_code==422
