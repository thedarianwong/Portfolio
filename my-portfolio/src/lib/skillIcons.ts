import {
  SiPython, SiTypescript, SiJavascript, SiCplusplus, SiPostgresql,
  SiPandas, SiNumpy, SiTableau, SiScikitlearn, SiStreamlit, SiSnowflake, SiMetabase,
  SiReact, SiNextdotjs, SiFirebase, SiSupabase, SiNodedotjs, SiExpress, SiFlutter,
  SiGit, SiDocker, SiApacheairflow, SiDbt, SiAmazonwebservices, SiGitlab, SiFigma, SiApachespark,
} from 'react-icons/si';
import { FiCode, FiBarChart2, FiCloud } from 'react-icons/fi';
import type { IconType } from 'react-icons';

export type SkillIconConfig = { icon: IconType; color: string };

// Real brand marks/colors, not decorative icon-set filler — each
// instrument's own logo, matching what the trading-screener metaphor
// promises ("a symbol you'd recognize").
export const skillIcons: Record<string, SkillIconConfig> = {
  python:     { icon: SiPython,             color: '#3776AB' },
  typescript: { icon: SiTypescript,         color: '#3178C6' },
  javascript: { icon: SiJavascript,         color: '#F7DF1E' },
  sql:        { icon: SiPostgresql,         color: '#336791' },
  java:       { icon: FiCode,               color: '#ED8B00' },
  cpp:        { icon: SiCplusplus,          color: '#659AD2' },
  pandas:     { icon: SiPandas,             color: '#E0A0C8' },
  powerbi:    { icon: FiBarChart2,          color: '#F2C811' },
  tableau:    { icon: SiTableau,            color: '#E97627' },
  numpy:      { icon: SiNumpy,              color: '#4DABCF' },
  sklearn:    { icon: SiScikitlearn,        color: '#F7931E' },
  streamlit:  { icon: SiStreamlit,          color: '#FF4B4B' },
  snowflake:  { icon: SiSnowflake,          color: '#29B5E8' },
  metabase:   { icon: SiMetabase,           color: '#509EE3' },
  spark:      { icon: SiApachespark,        color: '#E25A1C' },
  react:      { icon: SiReact,              color: '#61DAFB' },
  nextjs:     { icon: SiNextdotjs,          color: '#FFFFFF' },
  firebase:   { icon: SiFirebase,           color: '#FFCA28' },
  supabase:   { icon: SiSupabase,           color: '#3ECF8E' },
  nodejs:     { icon: SiNodedotjs,          color: '#5FA04E' },
  express:    { icon: SiExpress,            color: '#CCCCCC' },
  flutter:    { icon: SiFlutter,            color: '#54C5F8' },
  figma:      { icon: SiFigma,              color: '#F24E1E' },
  git:        { icon: SiGit,                color: '#F05032' },
  docker:     { icon: SiDocker,             color: '#2496ED' },
  adf:        { icon: FiCloud,              color: '#0078D4' },
  airflow:    { icon: SiApacheairflow,      color: '#017CEE' },
  dbt:        { icon: SiDbt,                color: '#FF694B' },
  aws:        { icon: SiAmazonwebservices,  color: '#FF9900' },
  azure:      { icon: FiCloud,              color: '#0089D6' },
  postgresql: { icon: SiPostgresql,         color: '#336791' },
  gitlab:     { icon: SiGitlab,             color: '#FC6D26' },
};
