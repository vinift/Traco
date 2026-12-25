LOCAL_PATH := $(call my-dir)
include $(CLEAR_VARS)
LOCAL_MODULE := traco_lm
LOCAL_SRC_FILES := lm.c jni.c
LOCAL_CFLAGS := -O3 -ffast-math -march=armv8.2-a+dotprod -fvisibility=hidden -Wall -Wno-unused-function -Wno-logical-op-parentheses
LOCAL_LDFLAGS := -Wl,-z,max-page-size=16384
include $(BUILD_SHARED_LIBRARY)
