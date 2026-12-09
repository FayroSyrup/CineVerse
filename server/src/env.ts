// Reads settings from server/.env
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function need(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000',
  jwtSecret: need('JWT_SECRET'),
  db: {
    user: need('DB_USER'),
    password: need('DB_PASSWORD'),
    // Easy Connect string: host:port/service
    connectString: `${process.env.DB_HOST ?? 'localhost'}:${process.env.DB_PORT ?? '1521'}/${process.env.DB_SERVICE ?? 'XEPDB1'}`,
  },
};