export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Eventora API',
    version: '1.0.0',
    description:
      'RESTful Event Ticket Booking System API with JWT authentication, role-based access control, and concurrency-safe PostgreSQL transactions.'
  },
  servers: [
    {
      url: '/api',
      description: 'Eventora API base path'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } }
            }
          }
        }
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', example: 'Aarav Mehta' },
          email: { type: 'string', format: 'email', example: 'aarav@example.com' },
          password: { type: 'string', minLength: 8, example: 'Password123!' }
        }
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'aarav@example.com' },
          password: { type: 'string', example: 'Password123!' }
        }
      },
      EventRequest: {
        type: 'object',
        required: ['eventCode', 'name', 'venue', 'category', 'dateTime', 'ticketPrice', 'totalSeats'],
        properties: {
          eventCode: { type: 'string', example: 'EVT-BLR-001' },
          name: { type: 'string', example: 'Bengaluru Indie Night' },
          description: { type: 'string', example: 'Live indie showcase' },
          venue: { type: 'string', example: 'Indiranagar Club, Bengaluru' },
          category: {
            type: 'string',
            enum: ['Music', 'Technology', 'Sports', 'Theatre', 'Comedy', 'Workshops', 'Conferences']
          },
          dateTime: { type: 'string', format: 'date-time' },
          ticketPrice: { type: 'number', example: 799 },
          totalSeats: { type: 'integer', minimum: 1, example: 150 },
          imageUrl: { type: 'string', nullable: true }
        }
      },
      BookTicketsRequest: {
        type: 'object',
        required: ['tickets'],
        properties: {
          tickets: { type: 'integer', minimum: 1, example: 2 }
        }
      },
      AddSeatsRequest: {
        type: 'object',
        required: ['seats'],
        properties: {
          seats: { type: 'integer', minimum: 1, example: 50 }
        }
      }
    }
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Health check',
        responses: { '200': { description: 'Service is healthy' } }
      }
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } }
        },
        responses: {
          '201': { description: 'User registered' },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already exists' }
        }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive JWT',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } }
        },
        responses: {
          '200': { description: 'Authenticated' },
          '401': { description: 'Invalid credentials' }
        }
      }
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Current user' },
          '401': { description: 'Unauthorized' }
        }
      }
    },
    '/events': {
      get: {
        tags: ['Events'],
        summary: 'List all upcoming non-deleted events',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Upcoming events list' }, '401': { description: 'Unauthorized' } }
      },
      post: {
        tags: ['Events'],
        summary: 'Create a new event (Admin only)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/EventRequest' } } }
        },
        responses: {
          '201': { description: 'Event created' },
          '403': { description: 'Admin access required' },
          '409': { description: 'Duplicate eventCode' }
        }
      }
    },
    '/events/search': {
      get: {
        tags: ['Events'],
        summary: 'Search and filter events',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'name', in: 'query', schema: { type: 'string' } },
          { name: 'venue', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['dateTime', 'ticketPrice', 'name'] } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } }
        ],
        responses: { '200': { description: 'Filtered events' }, '400': { description: 'Invalid filter range' } }
      }
    },
    '/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Get event details by ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Event details' }, '404': { description: 'Event not found' } }
      },
      put: {
        tags: ['Events'],
        summary: 'Update event details (Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Event updated' }, '403': { description: 'Forbidden' }, '409': { description: 'Conflict' } }
      },
      delete: {
        tags: ['Events'],
        summary: 'Soft-delete event while preserving booking history (Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Event deleted' }, '403': { description: 'Forbidden' }, '404': { description: 'Not found' } }
      }
    },
    '/events/{id}/book': {
      post: {
        tags: ['Bookings'],
        summary: 'Book tickets atomically for an upcoming event',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BookTicketsRequest' } } }
        },
        responses: {
          '201': { description: 'Booking confirmed' },
          '400': { description: 'Invalid tickets or past event' },
          '409': { description: 'Insufficient seats or sold out' }
        }
      }
    },
    '/events/{id}/add-seats': {
      post: {
        tags: ['Events'],
        summary: 'Add seats to an event (Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/AddSeatsRequest' } } }
        },
        responses: { '200': { description: 'Seats added' }, '403': { description: 'Forbidden' } }
      }
    },
    '/bookings/me': {
      get: {
        tags: ['Bookings'],
        summary: 'List logged-in user bookings',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'User bookings' } }
      }
    },
    '/bookings/{id}/cancel': {
      post: {
        tags: ['Bookings'],
        summary: 'Cancel booking and restore seats atomically (Owner only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Booking cancelled' },
          '400': { description: 'Event already started' },
          '403': { description: 'Not booking owner' },
          '409': { description: 'Already cancelled' }
        }
      }
    }
  }
};
