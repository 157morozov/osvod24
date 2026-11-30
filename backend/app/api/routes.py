from typing import Any

from fastapi import APIRouter

from ..pages import CLIENT_CONFIG

router: APIRouter = APIRouter()


@router.get('')
def get_routes() -> dict[str, Any]:
    return CLIENT_CONFIG
