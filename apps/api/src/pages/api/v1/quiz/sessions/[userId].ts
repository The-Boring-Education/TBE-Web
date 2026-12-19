import type { NextApiRequest, NextApiResponse } from "next";

import { getUserQuizSessionsFromDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json(sendAPIResponse({ status: false, message: "Method not allowed" }));
  }

  const { userId } = req.query;
  const { status } = req.query;

  // Validation
  if (!userId || typeof userId !== "string") {
    return res
      .status(400)
      .json(sendAPIResponse({ status: false, message: "User ID is required" }));
  }

  if (
    status &&
    !["in_progress", "completed", "abandoned"].includes(status as string)
  ) {
    return res.status(400).json(
      sendAPIResponse({
        status: false,
        message: "Invalid status. Must be in_progress, completed, or abandoned",
      }),
    );
  }

  try {
    const { data: sessions, error } = await getUserQuizSessionsFromDB(
      userId,
      status as "in_progress" | "completed" | "abandoned",
    );

    if (error) {
      return res
        .status(400)
        .json(
          sendAPIResponse({ status: false, message: "Error occurred", error }),
        );
    }

    // Format sessions for frontend consumption
    const formattedSessions =
      sessions?.map((session: any) => {
        const answeredQuestions = session.questions.filter(
          (q: any) => q.userAnswer !== undefined,
        ).length;

        return {
          sessionId: session._id,
          quizId: session.quizId,
          categoryName: session.categoryName,
          difficulty: session.difficulty,
          status: session.status,
          progress: {
            answered: answeredQuestions,
            total: session.questionCount,
            percentage: Math.round(
              (answeredQuestions / session.questionCount) * 100,
            ),
          },
          score: session.score,
          percentage: session.percentage,
          totalTime: session.totalTime,
          startedAt: session.startedAt,
          completedAt: session.completedAt,
          canResume:
            session.status === "in_progress" &&
            answeredQuestions < session.questionCount,
        };
      }) || [];

    res.status(200).json(
      sendAPIResponse({
        status: true,
        data: formattedSessions,
      }),
    );
  } catch (error) {
    logger.error("Error fetching user sessions", {
      error: error instanceof Error ? error.message : String(error),
    });
    res
      .status(500)
      .json(
        sendAPIResponse({ status: false, message: "Internal server error" }),
      );
  }
}

export default withApiHandler(withUserAuth(handler, { ownerRequired: true }));
