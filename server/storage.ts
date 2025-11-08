import { 
  users, 
  polls, 
  pollOptions, 
  votes,
  type User, 
  type InsertUser, 
  type Poll, 
  type InsertPoll,
  type PollOption,
  type InsertPollOption,
  type Vote,
  type InsertVote,
  type PollWithOptions,
  type PollWithResults,
} from "@shared/schema";
import { db, pool } from "./db";
import { eq, sql } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Poll operations
  getPolls(): Promise<PollWithOptions[]>;
  getPoll(id: string): Promise<PollWithOptions | undefined>;
  getPollByNumber(pollNumber: number): Promise<PollWithOptions | undefined>;
  createPoll(poll: InsertPoll, createdById: string, options: Omit<InsertPollOption, 'pollId'>[]): Promise<Poll>;
  updatePoll(pollId: string, poll: Partial<InsertPoll>, options: Omit<InsertPollOption, 'pollId'>[]): Promise<void>;
  deletePoll(pollId: string): Promise<void>;
  
  // Vote operations
  createVote(vote: InsertVote): Promise<Vote>;
  getUserVoteForPoll(userId: string, pollId: string): Promise<Vote | undefined>;
  getPollResults(pollId: string): Promise<PollWithResults | undefined>;

  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({ 
      pool, 
      createTableIfMissing: true 
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getPolls(): Promise<PollWithOptions[]> {
    const pollsData = await db.query.polls.findMany({
      with: {
        options: {
          orderBy: (options, { asc }) => [asc(options.orderIndex)],
        },
        createdBy: {
          columns: {
            id: true,
            username: true,
          },
        },
      },
      orderBy: (polls, { desc }) => [desc(polls.createdAt)],
    });

    return pollsData as PollWithOptions[];
  }

  async getPoll(id: string): Promise<PollWithOptions | undefined> {
    const poll = await db.query.polls.findFirst({
      where: eq(polls.id, id),
      with: {
        options: {
          orderBy: (options, { asc }) => [asc(options.orderIndex)],
        },
        createdBy: {
          columns: {
            id: true,
            username: true,
          },
        },
      },
    });

    return poll as PollWithOptions | undefined;
  }

  async getPollByNumber(pollNumber: number): Promise<PollWithOptions | undefined> {
    const poll = await db.query.polls.findFirst({
      where: eq(polls.pollNumber, pollNumber),
      with: {
        options: {
          orderBy: (options, { asc }) => [asc(options.orderIndex)],
        },
        createdBy: {
          columns: {
            id: true,
            username: true,
          },
        },
      },
    });

    return poll as PollWithOptions | undefined;
  }

  async createPoll(insertPoll: InsertPoll, createdById: string, options: Omit<InsertPollOption, 'pollId'>[]): Promise<Poll> {
    const [poll] = await db.insert(polls).values({
      ...insertPoll,
      createdById,
    }).returning();
    
    if (options.length > 0) {
      await db.insert(pollOptions).values(
        options.map(opt => ({
          ...opt,
          pollId: poll.id,
        }))
      );
    }

    return poll;
  }

  async updatePoll(pollId: string, pollData: Partial<InsertPoll>, options: Omit<InsertPollOption, 'pollId'>[]): Promise<void> {
    // Update poll basic info
    await db.update(polls)
      .set(pollData)
      .where(eq(polls.id, pollId));

    // Delete existing options
    await db.delete(pollOptions).where(eq(pollOptions.pollId, pollId));

    // Insert new options
    if (options.length > 0) {
      await db.insert(pollOptions).values(
        options.map(opt => ({
          ...opt,
          pollId,
        }))
      );
    }
  }

  async deletePoll(pollId: string): Promise<void> {
    await db.delete(polls).where(eq(polls.id, pollId));
  }

  async createVote(insertVote: InsertVote): Promise<Vote> {
    const [vote] = await db.insert(votes).values(insertVote).returning();
    return vote;
  }

  async getUserVoteForPoll(userId: string, pollId: string): Promise<Vote | undefined> {
    const [vote] = await db
      .select()
      .from(votes)
      .where(sql`${votes.userId} = ${userId} AND ${votes.pollId} = ${pollId}`);
    return vote || undefined;
  }

  async getPollResults(pollId: string): Promise<PollWithResults | undefined> {
    const poll = await this.getPoll(pollId);
    if (!poll) return undefined;

    const voteResults = await db
      .select({
        optionId: votes.optionId,
        count: sql<number>`count(*)::int`,
      })
      .from(votes)
      .where(eq(votes.pollId, pollId))
      .groupBy(votes.optionId);

    const totalVotes = voteResults.reduce((sum, result) => sum + result.count, 0);

    const optionResults = poll.options.map(option => {
      const voteCount = voteResults.find(r => r.optionId === option.id)?.count || 0;
      const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
      
      return {
        option,
        voteCount,
        percentage,
      };
    });

    return {
      ...poll,
      totalVotes,
      optionResults,
    } as PollWithResults;
  }
}

export const storage = new DatabaseStorage();
