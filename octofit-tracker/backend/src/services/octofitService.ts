import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function deliberateBadRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function deliberateNotFound(message: string) {
  return Object.assign(new Error(message), { status: 404 });
}

function serializeActivity(activity: { _id: unknown; user: unknown; team: unknown; type: string; minutes: number; points: number; occurredAt: Date }) {
  return {
    _id: activity._id?.toString(),
    user: activity.user?.toString(),
    team: activity.team?.toString(),
    type: activity.type,
    minutes: activity.minutes,
    points: activity.points,
    occurredAt: activity.occurredAt,
  };
}

export async function listActivities() {
  const activities = await Activity.find().lean();
  return activities.map((activity) => serializeActivity(activity));
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw deliberateBadRequest('Invalid activity');

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (typeof userId !== 'string' || !mongoose.isValidObjectId(userId)) {
    throw deliberateBadRequest('A valid userId is required');
  }
  if (typeof teamId !== 'string' || !mongoose.isValidObjectId(teamId)) {
    throw deliberateBadRequest('A valid teamId is required');
  }
  if (typeof type !== 'string' || type.trim().length === 0) {
    throw deliberateBadRequest('A valid activity type is required');
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw deliberateBadRequest('Minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw deliberateNotFound('User not found');
  if (!team) throw deliberateNotFound('Team not found');

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return serializeActivity(activity.toObject());
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  throw Object.assign(new Error('Team validation is not implemented yet'), { status: 501 });
}

export async function getLeaderboard() {
  return [];
}

export async function suggestWorkouts(_userEmail: string) {
  return Workout.find().limit(1).lean();
}

export { User };
