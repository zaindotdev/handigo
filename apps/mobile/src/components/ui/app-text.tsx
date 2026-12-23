import { useTranslation } from "@/store/language";
import { cn } from "@/utils/cn";
import { Text, type TextProps } from "react-native";

type AppTextProps = TextProps & {
  /** Extra classes applied only in Urdu: size, line height, headroom */
  urduClassName?: string;
  urduBold?: boolean;
};

export function AppText({ className, urduClassName, urduBold, style, ...props }: AppTextProps) {
  const { isRTL } = useTranslation();

  return (
    <Text
      {...props}
      className={cn(
        className,
        isRTL && (urduBold ? "font-body-urdu-semibold" : "font-body-urdu"),
        isRTL && urduClassName,
      )}
      // no Tailwind utility exists for writingDirection
      style={[style, isRTL && { writingDirection: "rtl" }]}
    />
  );
}
