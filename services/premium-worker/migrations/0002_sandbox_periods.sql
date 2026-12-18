-- Periods paid for with a store test purchase (App Review, TestFlight). Their budget is fixed by config
-- and their spend stays out of the revenue breaker and the subscriber count.
ALTER TABLE periods ADD COLUMN sandbox INTEGER NOT NULL DEFAULT 0 CHECK (sandbox IN (0,1));
