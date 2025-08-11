import swaggerJsdoc from 'swagger-jsdoc';
import { config } from './index';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: config.swagger.title,
      version: config.swagger.version,
      description: `${config.swagger.description} - Güvenli ve modüler authentication sistemi`,
      contact: config.swagger.contact,
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: `http://${config.server.host}:${config.server.port}`,
        description: 'Development server',
      },
      {
        url: 'https://api.scorrer.com',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token ile authentication',
        },
      },
      schemas: {
        ApiResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true,
            },
            message: {
              type: 'string',
              example: 'İşlem başarılı',
            },
            data: {
              type: 'object',
            },
            error: {
              type: 'string',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
        PaginatedResponse: {
          allOf: [
            { $ref: '#/components/schemas/ApiResponse' },
            {
              type: 'object',
              properties: {
                pagination: {
                  type: 'object',
                  properties: {
                    page: {
                      type: 'integer',
                      example: 1,
                    },
                    limit: {
                      type: 'integer',
                      example: 10,
                    },
                    total: {
                      type: 'integer',
                      example: 100,
                    },
                    totalPages: {
                      type: 'integer',
                      example: 10,
                    },
                  },
                },
              },
            },
          ],
        },
        User: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            email: { type: 'string', format: 'email' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            role: { type: 'string', enum: ['admin', 'user'] },
            isActive: { type: 'boolean' },
            isEmailVerified: { type: 'boolean' },
            lastLoginAt: { type: 'string', format: 'date-time' },
            profilePicture: { type: 'string' },
            phoneNumber: { type: 'string' },
            dateOfBirth: { type: 'string', format: 'date' },
            preferences: {
              type: 'object',
              properties: {
                language: { type: 'string', enum: ['tr', 'en'] },
                timezone: { type: 'string' },
                notifications: {
                  type: 'object',
                  properties: {
                    email: { type: 'boolean' },
                    push: { type: 'boolean' },
                    sms: { type: 'boolean' },
                  },
                },
              },
            },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Session: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            userId: { type: 'string' },
            sessionId: { type: 'string' },
            deviceInfo: {
              type: 'object',
              properties: {
                userAgent: { type: 'string' },
                deviceType: { type: 'string', enum: ['mobile', 'desktop', 'tablet'] },
                browser: { type: 'string' },
                os: { type: 'string' },
                ipAddress: { type: 'string' },
              },
            },
            role: { type: 'string', enum: ['admin', 'user'] },
            isActive: { type: 'boolean' },
            lastActivity: { type: 'string', format: 'date-time' },
            expiresAt: { type: 'string', format: 'date-time' },
            loginAt: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            rememberMe: { type: 'boolean' },
          },
        },
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password', 'firstName', 'lastName'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            firstName: { type: 'string', maxLength: 50 },
            lastName: { type: 'string', maxLength: 50 },
            role: { type: 'string', enum: ['admin', 'user'] },
          },
        },
        TokenPair: {
          type: 'object',
          properties: {
            accessToken: { type: 'string' },
            refreshToken: { type: 'string' },
            expiresIn: { type: 'integer' },
          },
        },
        Match: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            tffId: { type: 'string' },
            homeTeam: { type: 'string' },
            awayTeam: { type: 'string' },
            homeTeamScore: { type: 'number' },
            awayTeamScore: { type: 'number' },
            matchDate: { type: 'string', format: 'date-time' },
            matchTime: { type: 'string' },
            status: { type: 'string', enum: ['scheduled', 'live', 'finished', 'postponed', 'cancelled'] },
            competition: { type: 'string' },
            season: { type: 'string' },
            week: { type: 'number' },
            venue: { type: 'string' },
            referee: { type: 'string' },
            lastUpdated: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        TeamStanding: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            teamName: { type: 'string' },
            competition: { type: 'string' },
            season: { type: 'string' },
            week: { type: 'number' },
            position: { type: 'number' },
            played: { type: 'number' },
            won: { type: 'number' },
            drawn: { type: 'number' },
            lost: { type: 'number' },
            goalsFor: { type: 'number' },
            goalsAgainst: { type: 'number' },
            goalDifference: { type: 'number' },
            points: { type: 'number' },
            lastFiveResults: { type: 'array', items: { type: 'string', enum: ['W', 'D', 'L'] } },
            form: { type: 'string' },
            lastUpdated: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        SystemSettings: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            predictionTimeRules: {
              type: 'object',
              properties: {
                allowPredictionsAfterMatchStart: { type: 'boolean' },
              },
            },
            predictionChangeRules: {
              type: 'object',
              properties: {
                allowUnlimitedChanges: { type: 'boolean' },
                allowChangesAfterMatchStart: { type: 'boolean' },
              },
            },
            systemSettings: {
              type: 'object',
              properties: {
                predictionPoints: {
                  type: 'object',
                  properties: {
                    exactScore: { type: 'number' },
                    correctResult: { type: 'number' },
                    wrongPrediction: { type: 'number' },
                  },
                },
                maxPredictionsPerMatch: { type: 'number' },
              },
            },
            updatedBy: { type: 'string' },
            lastUpdated: { type: 'string', format: 'date-time' },
            isActive: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        UserPrediction: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            userId: { type: 'string' },
            matchId: { type: 'string' },
            fixtureId: { type: 'string' },
            homeScore: { type: 'number' },
            awayScore: { type: 'number' },
            predictedResult: { type: 'string', enum: ['H', 'A', 'D'] },
            status: { type: 'string', enum: ['active', 'changed', 'cancelled'] },
            changeCount: { type: 'number' },
            lastChangedAt: { type: 'string', format: 'date-time' },
            points: { type: 'number' },
            pointsBreakdown: {
              type: 'object',
              properties: {
                exactScore: { type: 'number' },
                correctResult: { type: 'number' },
                total: { type: 'number' },
              },
            },
            predictedAt: { type: 'string', format: 'date-time' },
            lastUpdated: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    tags: [
      {
        name: 'Authentication',
        description: 'Kullanıcı giriş, çıkış ve token yönetimi',
      },
      {
        name: 'Users',
        description: 'Kullanıcı yönetimi ve profil işlemleri',
      },
      {
        name: 'TFF Data Management',
        description: 'TFF veri yönetimi ve scraping işlemleri',
      },
      {
        name: 'User Predictions',
        description: 'Kullanıcı tahmin sistemi',
      },
      {
        name: 'Admin Settings',
        description: 'Admin sistem ayarları yönetimi',
      },
      {
        name: 'Test',
        description: 'Test ve mock veri yönetimi',
      },
    ],
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.ts'], // Swagger JSDoc'ları bu dosyalarda aranacak
};

export const swaggerSpec = swaggerJsdoc(options);
