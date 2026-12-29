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
  const teams = await Team.find().lean();
  return teams.map((team) => ({
    _id: team._id.toString(),
    name: team.name,
    mascot: team.mascot,
    members: team.members.map((member) => member.toString()),
  }));
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw deliberateBadRequest('Invalid team');

  const { name, mascot, members } = input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (typeof name !== 'string' || name.trim().length === 0) {
    throw deliberateBadRequest('A team name is required');
  }
  if (typeof mascot !== 'string' || mascot.trim().length === 0) {
    throw deliberateBadRequest('A team mascot is required');
  }

  const memberIds = members ?? [];
  if (!Array.isArray(memberIds)) throw deliberateBadRequest('Team members must be an array');

  for (const memberId of memberIds) {
    if (typeof memberId !== 'string' || !mongoose.isValidObjectId(memberId)) {
      throw deliberateBadRequest('A valid member ID is required');
    }
  }

  const uniqueMemberIds = [...new Set(memberIds as string[])];
  const existingMembers = await User.find({
    _id: { $in: uniqueMemberIds },
  }).select('_id').lean();
  if (existingMembers.length !== uniqueMemberIds.length) {
    throw deliberateNotFound('One or more team members were not found');
  }

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: existingMembers.map((member) => member._id),
  });
  return {
    _id: team._id.toString(),
    name: team.name,
    mascot: team.mascot,
    members: team.members.map((member) => member.toString()),
  };
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().select('_id name').lean(),
    Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(totals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));
  const rankedTeams = teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints);

  return rankedTeams.map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw deliberateNotFound('User not found');

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const activityType = recentActivity?.type.toLowerCase();
  const activityFocus = activityType
    ? ({
        run: 'endurance',
        running: 'endurance',
        cycle: 'endurance',
        cycling: 'endurance',
        cardio: 'endurance',
        strength: 'strength',
        weights: 'strength',
        walk: 'mobility',
        walking: 'mobility',
        yoga: 'mobility',
        stretch: 'mobility',
      }[activityType] ?? activityType)
    : undefined;
  const focus = activityFocus ?? user.fitnessGoal;
  const workouts = await Workout.find({ focus }).lean();
  const reason = recentActivity
    ? `Recommended based on your recent ${recentActivity.type} activity.`
    : `Recommended based on your ${user.fitnessGoal} fitness goal.`;

  return workouts.map((workout) => ({ ...workout, reason }));
}

export { User };
