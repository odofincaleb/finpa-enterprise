import React, { useMemo } from "react";
import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { APP_TIER, type ThemeColors } from "../theme/colors";

const logo = APP_TIER === "enterprise" ? require("../../assets-enterprise/logo.jpg") : require("../../assets/logo.jpg");

type Props = {
  size?: number;
  showWordmark?: boolean;
  tagline?: string;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
};

/** FINPA logo (includes wordmark in the artwork). Optional tagline beside/under. */
export function BrandMark({
  size = 56,
  showWordmark = false,
  tagline,
  style,
  imageStyle,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isEnterprise = APP_TIER === "enterprise";
  const brandSub = isEnterprise ? "Enterprise" : "Business";

  return (
    <View style={[styles.wrap, style]}>
      <Image
        source={logo}
        style={[
          {
            width: size,
            height: size,
            borderRadius: size * 0.22,
          },
          imageStyle,
        ]}
        resizeMode="cover"
        accessibilityLabel={isEnterprise ? "FINPA Enterprise" : "FINPA Business"}
      />
      {showWordmark || tagline ? (
        <View style={styles.textCol}>
          {showWordmark ? (
            <View>
              <Text style={styles.brand}>FINPA</Text>
              <Text style={styles.brandSub}>{brandSub}</Text>
            </View>
          ) : null}
          {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    textCol: {
      flexShrink: 1,
    },
    brand: {
      color: c.mist,
      fontFamily: "Fraunces_600SemiBold",
      fontSize: 22,
      letterSpacing: -0.3,
      lineHeight: 24,
    },
    brandSub: {
      color: c.sageBright,
      fontFamily: "DMSans_700Bold",
      fontSize: 12,
      letterSpacing: 1.2,
      lineHeight: 14,
      textTransform: "uppercase",
    },
    tagline: {
      color: c.sageBright,
      fontFamily: "DMSans_500Medium",
      fontSize: 12,
      marginTop: 2,
    },
  });
}
