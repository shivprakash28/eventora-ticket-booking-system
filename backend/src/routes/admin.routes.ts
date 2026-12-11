import { BookingStatus, Role } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { toEventDto } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';
import { toMoneyNumber } from '../utils/money';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole(Role.ADMIN));

adminRouter.get(
  '/events',
  asyncHandler(async (_req, res) => {
    const events = await prisma.event.findMany({
      where: { deletedAt: null },
      orderBy: [{ dateTime: 'asc' }, { id: 'asc' }]
    });
    res.status(200).json({ events: events.map(toEventDto) });
  })
);

adminRouter.get(
  '/analytics',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const [activeEvents, confirmedAgg, confirmedByEvent, categoryCounts] = await Promise.all([
      prisma.event.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, category: true, dateTime: true, totalSeats: true, seatsAvailable: true }
      }),
      prisma.booking.aggregate({
        where: { status: BookingStatus.CONFIRMED },
        _count: { id: true },
        _sum: { tickets: true, totalPrice: true }
      }),
      prisma.booking.groupBy({
        by: ['eventId'],
        where: { status: BookingStatus.CONFIRMED },
        _sum: { tickets: true, totalPrice: true },
        _count: { id: true },
        orderBy: { _sum: { tickets: 'desc' } },
        take: 5
      }),
      prisma.event.groupBy({
        by: ['category'],
        where: { deletedAt: null },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } }
      })
    ]);

    const eventMap = new Map(activeEvents.map((e) => [e.id, e]));

    const totalEvents = activeEvents.length;
    const upcomingEvents = activeEvents.filter((e) => e.dateTime > now).length;
    const totalAvailableSeats = activeEvents.reduce((sum, e) => sum + e.seatsAvailable, 0);

    const popularEvents = confirmedByEvent
      .map((row) => {
        const evt = eventMap.get(row.eventId);
        if (!evt) return null;
        return {
          eventId: row.eventId,
          name: evt.name,
          category: evt.category,
          ticketsBooked: row._sum.tickets ?? 0,
          bookingValue: toMoneyNumber(row._sum.totalPrice ?? 0),
          bookingsCount: row._count.id
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    res.status(200).json({
      analytics: {
        totalEvents,
        upcomingEvents,
        confirmedBookings: confirmedAgg._count.id,
        ticketsBooked: confirmedAgg._sum.tickets ?? 0,
        totalAvailableSeats,
        bookingValue: toMoneyNumber(confirmedAgg._sum.totalPrice ?? 0),
        popularEvents,
        categoryDistribution: categoryCounts.map((c) => ({
          category: c.category,
          count: c._count.id
        }))
      }
    });
  })
);
