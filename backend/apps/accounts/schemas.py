"""账号域 Ninja schema，字段名与 frontend/src/types User 同构。"""

from __future__ import annotations

from ninja import Schema

from apps.common.api_schemas import media_url


class UserOut(Schema):
    id: int
    username: str
    displayName: str
    role: str
    school: str | None = None
    college: str | None = None
    className: str | None = None
    avatar: str | None = None

    @staticmethod
    def from_orm_user(user) -> UserOut:
        return UserOut(
            id=user.id,
            username=user.username,
            displayName=user.display_name or user.username,
            role=user.role,
            school=user.school or None,
            college=user.college or None,
            className=user.class_name or None,
            avatar=media_url(user.avatar),
        )


class LoginIn(Schema):
    username: str
    password: str


class RegisterIn(Schema):
    username: str
    password: str
    role: str = "student"
    displayName: str | None = None
    school: str | None = None
    college: str | None = None
    className: str | None = None


class AuthResult(Schema):
    token: str
    user: UserOut


class NotificationOut(Schema):
    id: int
    category: str
    title: str
    content: str
    link: str
    isRead: bool
    createdAt: str


class MyCommentOut(Schema):
    id: int
    entryId: int
    entryTitle: str
    type: str
    content: str
    status: str
    createdAt: str


class MeStatsOut(Schema):
    favorites: int
    submissions: int
    works: int
    comments: int
    claims: int
    unreadNotifications: int


class ReadAllOut(Schema):
    updated: int
