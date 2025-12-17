// Utility functions for safe date parsing and formatting
import { format } from "date-fns";

export const safeFormatDate = (date, formatString = "PP") => {
  if (!date) return "N/A";

  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) {
      return "N/A";
    }
    return format(dateObj, formatString);
  } catch (error) {
    console.warn("Error formatting date:", error);
    return "N/A";
  }
};

export const isValidDate = (date) => {
  if (!date) return false;
  try {
    const dateObj = new Date(date);
    return !isNaN(dateObj.getTime());
  } catch (error) {
    return false;
  }
};

export const safeCreateDate = (date) => {
  if (!date) return new Date(0);
  try {
    const dateObj = new Date(date);
    return isNaN(dateObj.getTime()) ? new Date(0) : dateObj;
  } catch (error) {
    return new Date(0);
  }
};
