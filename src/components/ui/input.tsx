import { Keyboard, Mic, Plus, Send } from "lucide-react";
import * as React from "react";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, style, ...props }, ref) => {
    return (
      <input
        type={type}
        className={`flex h-10 w-full rounded-md border border-input  text-base file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm 
          ${className}`} // Updated focus color
        style={{ backgroundColor: 'transparent', ...style }} // Merge passed styles with defaults
        ref={ref}
        {...props}
      />


      
    );
  }
);

Input.displayName = "Input";

export { Input };
