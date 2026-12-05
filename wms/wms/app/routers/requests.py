import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import UserRequest
from app.schemas import RequestCreateIn, RequestOut, RequestResolveIn
from app.deps import get_current_user, require_permission

router = APIRouter(prefix="/requests", tags=["requests"])

@router.post("", response_model=RequestOut)
def create_request(
    data: RequestCreateIn,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # любой авторизованный пользователь может отправить запрос
    req = UserRequest(author_id=user.id, subject=data.subject, body=data.body)
    db.add(req)
    db.commit()
    db.refresh(req)
    return req

@router.get("/my", response_model=list[RequestOut])
def my_requests(user=Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(UserRequest)
        .filter_by(author_id=user.id)
        .order_by(UserRequest.created_at.desc())
        .all()
    )

@router.get("", response_model=list[RequestOut])
def all_requests(
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.requests")),
):
    # админ видит все запросы, новые сверху
    return db.query(UserRequest).order_by(UserRequest.created_at.desc()).all()

@router.post("/{request_id}/resolve", response_model=RequestOut)
def resolve_request(
    request_id: uuid.UUID,
    data: RequestResolveIn,
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.requests")),
):
    req = db.get(UserRequest, request_id)
    if not req:
        raise HTTPException(status_code=404, detail="запрос не найден")
    req.status = data.status
    req.admin_comment = data.admin_comment
    req.resolved_at = datetime.utcnow()
    db.commit()
    db.refresh(req)
    return req