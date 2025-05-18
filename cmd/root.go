package cmd

import (
	"fmt"
	"os"

	"duke-services/utils"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
)

// rootCmd represents the base command when called without any subcommands
var rootCmd = &cobra.Command{
	Use:   "tester",
	Short: "A local microservice testing tool",
	Long:  `A CLI tool to spin up and manage local microservice environments for testing.`,
}

func Execute() {
	err := rootCmd.Execute()
	if err != nil {
		os.Exit(1)
	}
}

func init() {
	cobra.OnInitialize(initConfig)

	rootCmd.PersistentFlags().StringVar(&utils.CfgFile, "config", "", "config file (default is ./config.yaml)")
}

func initConfig() {
	if utils.CfgFile != "" {
		viper.SetConfigFile(utils.CfgFile)
	} else {
		viper.AddConfigPath(".")
		viper.SetConfigName("config")
	}

	viper.AutomaticEnv()

	if err := viper.ReadInConfig(); err == nil {
		fmt.Fprintln(os.Stderr, "Using config file:", viper.ConfigFileUsed())
	}
}
