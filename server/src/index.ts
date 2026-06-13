import express from 'express';
import cors from 'cors';
import { prisma } from './prisma.config';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// BROKEN ENDPOINT: Multiple performance killers
app.get('/api/orders', async (req, res) => {
  try {
    // PROBLEM 1: No Pagination (Fetching all 500+ records at once)

    const totalOrders = await prisma.order.count();

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    const skip = (page - 1) * limit;

    const baseOrders = await prisma.order.findMany({
      orderBy: {
        createdAt: 'desc'
      },
      skip,
      take: limit
    });

    // PROBLEM 2: N+1 Query Issue (Fetching related data in a loop instead of a join)
    // This will fire 500+ separate database queries
    const orders = await prisma.order.findMany({
      orderBy: {
        createdAt: 'desc'
      },
      skip,
      take: limit,

      select: {
        id: true,
        status: true,
        total: true,
        createdAt: true,

        user: {
          select: {
            id: true,
            name: true
          }
        },

        items: {
          select: {
            quantity: true,

            product: {
              select: {
                id: true,
                name: true,
                price: true
              }
            }
          }
        }
      }
    });

    // PROBLEM 3: Blocking Event Loop (Sync processing of a large array)
    // Simulating heavy data transformation that freezes the server
    const processedData = ordersWithDetails.map(order => {
      const start = Date.now();
      while (Date.now() - start < 1) { /* Artificial 1ms block per order */ }
      return {
        ...order,
        _metadata: { processedAt: new Date().toISOString() }
      };
    });

    res.json({
      data: processedData,
      pagination: {
        page,
        limit,
        total: totalOrders,
        totalPages: Math.ceil(totalOrders / limit),
        hasNextPage: page * limit < totalOrders,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', server: 'broken' });
});

app.listen(PORT, () => {
  console.log(`Broken Server running at http://localhost:${PORT}`);
});
