import { useQuery } from "convex/react";
import { StyleSheet, Text, View } from "react-native";
import type { Id } from "../../../convex/_generated/dataModel";
import { api } from "../backend/api";
import { useLanguage } from "../i18n";
import { colors, type } from "../theme";
import { routineRoutingEnabled } from "./routingFeature";
import { requestDeliveryCopy } from "../../../shared/requestDeliveryCopy";

export function RequestDeliverySummary({requestId}:{requestId:Id<'legal_help_requests'>}) {
  const {locale}=useLanguage();
  const status=useQuery(api.helpRouting.status,routineRoutingEnabled?{requestId}:"skip");
  const copy=requestDeliveryCopy(status,routineRoutingEnabled,locale);
  return <View accessibilityLiveRegion="polite" style={styles.copy}><Text style={styles.title}>{copy.title}</Text><Text style={styles.body}>{copy.body}</Text>{copy.recipient?<Text style={styles.recipient}>{copy.recipient}</Text>:null}</View>;
}
const styles=StyleSheet.create({copy:{gap:10},title:{fontFamily:type.semibold,fontSize:23,lineHeight:30,color:colors.ink},body:{fontFamily:type.regular,fontSize:14,lineHeight:22,color:colors.inkMuted},recipient:{fontFamily:type.semibold,fontSize:16,lineHeight:23,color:colors.teal}});
