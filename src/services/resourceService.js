export function createResourceService(resourceRepository) {
  return {
    getAccessibleResources(user) {
      let accessLevel = "guest";

      if (user) {
        accessLevel = user.role === "paid" && user.paymentStatus === "paid"
          ? "paid"
          : "free";
      }

      return {
        accessLevel,
        resources: resourceRepository.findForAccessLevel(accessLevel)
      };
    }
  };
}
