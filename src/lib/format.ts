const dateFormat = new Intl.DateTimeFormat("ms-MY", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kuala_Lumpur",
});
const monthFormat = new Intl.DateTimeFormat("ms-MY", { month: "short", timeZone: "Asia/Kuala_Lumpur" });

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatMonth = (iso: string) => monthFormat.format(new Date(iso));
