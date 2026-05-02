# AASTU Auth Module API Guide

## Base URL
`http://localhost:3000/api/v1`

## Endpoints Summary

### Authentication (Public)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a new innovator. |
| `GET` | `/auth/verify-email/:token` | Verify email address. |
| `POST` | `/auth/resend-verification` | Resend verification link. |
| `POST` | `/auth/login` | Login and receive Access + Refresh tokens. |
| `POST` | `/auth/refresh-token` | Get a new Access token using a Refresh token. |
| `POST` | `/auth/forgot-password` | Request a password reset link. |
| `POST` | `/auth/reset-password` | Reset password using token. |

### Authentication (Protected)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/logout` | Revoke a refresh token and logout. | Yes |
| `POST` | `/auth/change-password` | Change password for logged in user. | Yes |

### User Profile (Protected)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/users/me` | Get current user profile. | Yes |
| `PUT` | `/users/me` | Update current user profile. | Yes |

## Roles
- `STU`: Innovator
- `MTR`: Mentor
- `CRD`: Coordinator
- `ADV`: Advisor
- `UIL`: University Industry Linkage
- `VP`: Vice President
- `PRES`: President

## Error Codes
- `AUTH_001`: Invalid credentials / Incorrect password
- `AUTH_002`: Account locked (failed attempts)
- `AUTH_003`: Email not verified
- `AUTH_004`: Invalid/Missing token
- `AUTH_005`: Token expired
- `AUTH_006`: Token revoked
- `AUTH_007`: User not found
- `AUTH_008`: Password mismatch/weak
- `AUTH_009`: Email exists
- `AUTH_010`: College/Dept info missing
- `AUTH_011`: Access denied / Account inactive
