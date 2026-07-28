import { Router } from "express";

export function createResourceRoutes(resourceService, authentication) {
  const router = Router();

  router.get("/", authentication.optional, (req, res) => {
    const result = resourceService.getAccessibleResources(req.user);

    res.status(200).json({
      success: true,
      data: result
    });
  });

  return router;
}
